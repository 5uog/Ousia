# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

python3 - "$@" <<'PY'
import gzip
import hashlib
import json
import pathlib
import subprocess
import sys
import tarfile

archive_path, architecture = sys.argv[1:]
tracked = subprocess.check_output(['git', 'ls-files', '-z']).decode().split('\0')
source_hashes = {}
for name in filter(None, tracked):
    path = pathlib.Path(name)
    if path.is_file() and path.stat().st_size > 32:
        content = path.read_bytes()
        source_hashes.setdefault(len(content), set()).add(hashlib.sha256(content).hexdigest())

with tarfile.open(archive_path) as archive:
    def blob(descriptor):
        algorithm, digest = descriptor['digest'].split(':', 1)
        assert algorithm == 'sha256', descriptor
        member = archive.getmember('blobs/sha256/' + digest)
        assert member.size == descriptor['size'], descriptor
        stream = archive.extractfile(member)
        assert hashlib.file_digest(stream, 'sha256').hexdigest() == digest, descriptor
        return archive.extractfile(member)

    def document(descriptor):
        return json.load(blob(descriptor))

    def leaves(index):
        for descriptor in index['manifests']:
            if descriptor['mediaType'].endswith('index.v1+json'):
                yield from leaves(document(descriptor))
            else:
                yield descriptor

    descriptors = list(leaves(json.load(archive.extractfile('index.json'))))
    runtime = [item for item in descriptors if item.get('platform', {}).get('os') == 'linux' and item['platform']['architecture'] == architecture]
    assert len(runtime) == 1, descriptors
    image = runtime[0]
    manifest = document(image)
    config = document(manifest['config'])
    assert config['os'] == 'linux' and config['architecture'] == architecture, (config['os'], config['architecture'])
    assert config['config']['User'] == 'ousia', config['config']['User']
    assert len(manifest['layers']) == len(config['rootfs']['diff_ids'])

    for layer, diff_id in zip(manifest['layers'], config['rootfs']['diff_ids'], strict=True):
        media_type = layer['mediaType']
        with blob(layer) as compressed:
            if media_type.endswith('.tar+gzip'):
                with gzip.GzipFile(fileobj=compressed) as uncompressed:
                    actual = hashlib.file_digest(uncompressed, 'sha256').hexdigest()
            else:
                assert media_type.endswith('.tar'), media_type
                actual = hashlib.file_digest(compressed, 'sha256').hexdigest()

        assert diff_id == 'sha256:' + actual, diff_id

        with tarfile.open(fileobj=blob(layer), mode='r|*') as contents:
            for member in contents:
                name = member.name.removeprefix('./').lstrip('/')
                assert not (name.startswith(('workspace/', 'artifacts/')) and not member.isdir()), name
                assert not name.startswith(('root/.ssh/', 'home/ousia/.ssh/')), name
                assert name not in ('root/.npmrc', 'home/ousia/.npmrc'), name
                if member.isfile() and member.size in source_hashes:
                    assert hashlib.file_digest(contents.extractfile(member), 'sha256').hexdigest() not in source_hashes[member.size], name

    attestations = [item for item in descriptors if item.get('annotations', {}).get('vnd.docker.reference.type') == 'attestation-manifest']
    assert len(descriptors) == 2 and len(attestations) == 1, descriptors
    attestation = attestations[0]
    assert attestation['annotations']['vnd.docker.reference.digest'] == image['digest'], attestation
    attestation_manifest = document(attestation)
    document(attestation_manifest['config'])
    predicates = set()
    for layer in attestation_manifest['layers']:
        statement = document(layer)
        assert any(subject['digest'].get('sha256') == image['digest'].split(':')[1] for subject in statement['subject']), statement['subject']
        predicates.add(statement['predicateType'])
    assert 'https://spdx.dev/Document' in predicates, predicates
    assert any(predicate.startswith('https://slsa.dev/provenance/') for predicate in predicates), predicates

    print(json.dumps({'config': manifest['config']['digest'], 'manifests': sorted(descriptors, key=lambda item: item['digest'])}))
PY
