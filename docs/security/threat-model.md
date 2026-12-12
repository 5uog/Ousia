# Threat Model

## Adversarial Preconditions

An adversary possessing the privileges of the operating-system account under which Ousia runs may inspect or alter its calculation records and settings. Such alterations may vitiate subsequent computations or impair the evidentiary integrity of retained results. Ousia relies upon host access control for the confidentiality of its local repositories and establishes no independent security boundary against an adversary possessing those privileges or against a privileged host administrator. Credentials inadvertently introduced into user material receive no protection from a dedicated credential vault.

## Execution Boundaries

| Domain             | Enforcement                                                                                              | Residual exposure                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Electron Main      | Custody of persistence, privileged desktop operations and release acquisition.                           | Compromise confers the application's process privileges.                                 |
| Preload / Renderer | Context isolation, sandboxing, web security and disabled Node integration; enumerated bridge operations. | A compromised Renderer may invoke exposed operations.                                    |
| IPC ingress        | Designated window, main-frame and expected-URL checks; versioned request validation.                     | Valid origin and shape afford no proof of user intention.                                |
| Native worker      | Separate process communicating through the calculation protocol.                                         | Execution under the invoking account supplies no independent confinement guarantee.      |
| Local persistence  | Database transactions and catalog consistency checks.                                                    | A process with sufficient filesystem permissions may alter data beyond these guarantees. |

Boundary enforcement is implemented in [`src/app/ipc/`](../../src/app/ipc/), [`src/preload/`](../../src/preload/), [`src/config/ipc/`](../../src/config/ipc/), [`src/constants/ipc.ts`](../../src/constants/ipc.ts), [`src/runtime/`](../../src/runtime/) and [`src/storage/`](../../src/storage/), with window and navigation constraints in the desktop lifecycle. Release-note rendering disables dangerous HTML and protocols in micromark; that constraint pertains to the particular rendering path.

## Acquisition and Supply-Chain Exposure

A hostile release service can withhold newer versions or supply spurious metadata; the updater possesses no independent proof of listing freshness. An adversary controlling the trusted signing key or capable of replacing the executing application and its embedded trust anchor may circumvent artifact authentication. A malicious dependency executes within the privileges afforded by its consuming process. Automated dependency and static analyses delimit evidence according to their respective coverage; their success establishes no general absence of exploitable defects.

A compromise within a development container can extend to host files over which its checkout mount confers write access. Editor-mediated credential exposure further depends upon the host session's authority. Container validation and release attestations afford no proof that the source is benign or the build host is free from compromise.
