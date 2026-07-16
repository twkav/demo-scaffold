# Kind and Skaffold — Talking Points

## kind

- Stands for **Kubernetes IN Docker** — runs a real Kubernetes cluster inside Docker containers on your machine
- Each cluster node is a Docker container, not a separate VM or host
- Quick to create and throw away — ideal for local development and CI without any cloud infrastructure
- Used here as a single-node cluster with the repo bind-mounted at `/repo`
- `make start` creates the cluster, installs ArgoCD, registers the app of apps, and builds the images

## Skaffold

- Handles fast local iteration — deploys the same Helm chart as ArgoCD but into the `dev-kavi` namespace
- Builds both images, loads them into the kind node, and deploys using `values-dev.yaml`
- Injects a freshly built image tag (`dev-<hash>`) so its builds never collide with the ArgoCD deployment
- Watches for file changes and redeploys automatically
- Port-forwards the frontend to `http://localhost:3001` and the backend to `http://localhost:8090`, running beside the ArgoCD-managed `store` app without port clashes
- Started with `make dev`, torn down with `make dev-delete`

## Skaffold vs the Helm CLI

The Helm CLI (`helm upgrade`, `helm template`, `--set`) is a **one-shot deploy tool** — you run a command, it renders the chart and applies it, and stops. You have to re-run it manually every time something changes.

Skaffold wraps Helm inside a **continuous dev loop**:

- **Build + deploy are coupled** — Skaffold builds the Docker images, computes a content-hash tag (`dev-<digest>`), and passes that tag directly into the Helm release via `setValueTemplates`. With a raw `helm upgrade` you would have to build, tag, and pass `--set image.tag=...` yourself every iteration.
- **Watch mode** — Skaffold watches source files and re-runs the full build → load → helm upgrade cycle on every change. The Helm CLI has no equivalent.
- **Image loading** — because `push: false` is set, Skaffold loads images straight into the kind node with `kind load`. A plain `helm upgrade` assumes the image is already in a registry accessible to the cluster.
- **Port forwarding** — Skaffold manages `kubectl port-forward` for the lifetime of the dev session and tears it down cleanly on exit. With the Helm CLI you would run port-forward commands separately.
- **Teardown** — `make dev-delete` (Skaffold) removes the namespace, port forwards, and release in one step. With the Helm CLI you would run `helm uninstall` and `kubectl delete namespace` manually.

In short: the Helm CLI is the engine; Skaffold is the driver that operates it continuously so you stay focused on code changes.

## Skaffold and Kustomize

This project does **not use Kustomize**. All environment differences (NodePort vs ClusterIP, image tags) are expressed purely through Helm values files:

- `values.yaml` — chart defaults
- `values-store.yaml` — ArgoCD / `store` namespace overrides (NodePort `30080` / `30300`)
- `values-dev.yaml` — Skaffold / `dev-kavi` namespace overrides (ClusterIP; image repo and tag injected at runtime)

Kustomize is an alternative overlay system that patches raw YAML rather than using chart templates. Skaffold supports it (`deploy.kustomize` in the config), but here Helm's values layering achieves the same goal with less ceremony, so Kustomize is not in the picture.
