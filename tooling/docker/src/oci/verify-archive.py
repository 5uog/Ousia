# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

import gzip
import json
import pathlib
import sys
import tarfile

from archive import (
    ALGORITHM,
    POLICY,
    archive_file,
    blob,
    digest,
    document,
    source_fingerprints,
    verify_layer_content,
)


def leaf_descriptors(archive, index):
    for descriptor in index['manifests']:
        if descriptor['mediaType'].endswith(POLICY['indexMediaSuffix']):
            yield from leaf_descriptors(archive, document(archive, descriptor))
        else:
            yield descriptor


def verify_oci(path, architecture):
    source_hashes = source_fingerprints()
    with tarfile.open(path) as archive:
        with archive_file(archive, POLICY['index']) as stream:
            descriptors = list(leaf_descriptors(archive, json.load(stream)))

        runtime = [
            item for item in descriptors
            if item.get('platform', {}).get('os') == POLICY['operatingSystem']
            and item['platform']['architecture'] == architecture
        ]
        assert len(runtime) == 1, descriptors
        image = runtime[0]
        manifest = document(archive, image)
        config = document(archive, manifest['config'])

        assert config['os'] == POLICY['operatingSystem'] and config['architecture'] == architecture, config
        assert config['config']['User'] == POLICY['user'], config['config']['User']
        assert len(manifest['layers']) == len(config['rootfs']['diff_ids'])

        for layer, expected in zip(manifest['layers'], config['rootfs']['diff_ids'], strict=True):
            with blob(archive, layer) as stream:
                if layer['mediaType'].endswith(POLICY['gzipLayerSuffix']):
                    with gzip.GzipFile(fileobj=stream) as uncompressed:
                        actual = digest(uncompressed)
                else:
                    assert layer['mediaType'].endswith(POLICY['layerSuffix']), layer['mediaType']
                    actual = digest(stream)

            assert actual == expected, expected
            verify_layer_content(archive, layer, source_hashes)

        attestations = [
            item for item in descriptors
            if item.get('annotations', {}).get(POLICY['attestationTypeKey']) == POLICY['attestationType']
        ]
        assert len(descriptors) == 2 and len(attestations) == 1, descriptors
        attestation = attestations[0]
        assert attestation['annotations'][POLICY['attestationReferenceKey']] == image['digest'], attestation
        attestation_manifest = document(archive, attestation)
        document(archive, attestation_manifest['config'])

        predicates = set()
        image_digest = image['digest'].split(':')[1]

        for layer in attestation_manifest['layers']:
            statement = document(archive, layer)
            assert any(
                subject['digest'].get(ALGORITHM) == image_digest
                for subject in statement['subject']
            ), statement['subject']
            predicates.add(statement['predicateType'])

        assert POLICY['sbomPredicate'] in predicates, predicates
        assert any(predicate.startswith(POLICY['provenancePredicatePrefix']) for predicate in predicates), predicates

        return {'config': manifest['config']['digest'], 'manifests': sorted(descriptors, key=lambda item: item['digest'])}


def verify_saved(path, metadata_path, daemon_layers):
    metadata = json.loads(pathlib.Path(metadata_path).read_text(encoding='utf-8'))
    with tarfile.open(path) as archive:
        with archive_file(archive, POLICY['dockerManifest']) as stream:
            manifest = json.load(stream)

        assert len(manifest) == 1, manifest
        image = manifest[0]

        with archive_file(archive, image['Config']) as stream:
            assert digest(stream) == metadata['config'], metadata['config']
            stream.seek(0)
            config = json.load(stream)

        expected = config['rootfs']['diff_ids']
        assert expected == json.loads(daemon_layers), expected
        assert len(image['Layers']) == len(expected), image['Layers']

        for name, layer_digest in zip(image['Layers'], expected, strict=True):
            with archive_file(archive, name) as stream:
                magic = stream.read(2)
                stream.seek(0)

                if magic == b'\x1f\x8b':
                    with gzip.GzipFile(fileobj=stream) as uncompressed:
                        actual = digest(uncompressed)
                else:
                    actual = digest(stream)

            assert actual == layer_digest, name


if __name__ == '__main__':
    mode, *arguments = sys.argv[1:]

    if mode == 'oci':
        print(json.dumps(verify_oci(*arguments)))
    elif mode == 'saved':
        verify_saved(*arguments)
    else:
        raise ValueError(mode)
