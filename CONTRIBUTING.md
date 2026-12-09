# External Participation

## Admission of Reports and Proposals

The [issue tracker](https://github.com/5uog/Ousia/issues) is open to the submission of technical observations concerning the application and proposals for its improvement. Reports of defects fall under the [Support Policy](SUPPORT.md), which prescribes the evidentiary particulars pertinent to their examination. Suspected vulnerabilities are subject to the confidential procedure in [SECURITY.md](SECURITY.md).

A proposal for functional improvement should identify the deficiency in the extant specification or the practical occasion for the proposed extension. The intended behavior must be sufficiently determinate to permit examination of its consequences for existing functionality. The admission of a proposal to discussion gives rise to no undertaking concerning its eventual implementation.

## Authority to Furnish Source Contributions

The proprietary character of the source repository is governed by [LICENSE](LICENSE). Where preparation or submission of a proposed amendment entails an act within a right reserved to the Proprietor, the requisite authority must subsist before that act is undertaken. A prospective contributor may seek such authorization through the issue tracker before undertaking the proposed work. The public availability of the repository and the availability of a Pull Request interface occasion no general grant of rights over its proprietary constituents.

Code submissions may be considered pursuant to the Proprietor's express authorization or an independently sufficient legal entitlement. The acquisition of permission to prepare an amendment does not confer authority to incorporate it into Ousia or to redistribute the resulting application.

## Disposition of Rights in Contributions

The title to a contribution remains governed by section 8 of [LICENSE](LICENSE). Where incorporation would necessitate the exercise of rights held by the contributor or another person, a separate written agreement sufficient for the contemplated incorporation, modification and distribution must be concluded before acceptance. The contributor must be entitled to furnish the material under the proposed terms; constituent material derived from third parties must be identified together with its governing license and provenance. No assignment of copyright is effected merely by the submission of a Pull Request.

## Technical Admissibility

The technical examination of a proposed change proceeds from the current source revision and the extant product contract. The submission should establish its purpose and explain the necessity of each new implementation unit. Architectural boundaries and the authoritative definitions maintained within the repository shall be respected. Changes affecting numerical computation require independently derived reference values; changes affecting persistence require verification of compatibility with existing data. Tests shall exercise the functional contract and the relevant failure conditions.

A proposed amendment must be accompanied by the results of the applicable repository quality gates (`npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run verify` and `npm run check`) and the pertinent regression tests. Where a verification cannot be performed, its omission and cause must be disclosed. The [Pull Request template](.github/PULL_REQUEST_TEMPLATE.md) provides the record of these particulars. The Proprietor retains the authority to determine technical admissibility and to require further examination before incorporation, as prescribed in [GOVERNANCE.md](GOVERNANCE.md).

Participation in the repository is subject to the [Code of Conduct](CODE_OF_CONDUCT.md). Credentials and confidential financial records have no place in a public submission.
