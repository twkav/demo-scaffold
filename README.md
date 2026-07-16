# Kind and Scaffold Demo

A local Kubernetes playground. A single node [kind](https://kind.sigs.k8s.io/) cluster runs a small demo app deployed two ways from one Helm chart: ArgoCD for GitOps into the `store` namespace, and Skaffold for fast local iteration into the `dev-kavi` namespace.

[kind](https://kind.sigs.k8s.io/) stands for Kubernetes IN Docker. It runs a real Kubernetes cluster inside Docker containers on your machine, where each node is a container rather than a separate VM or host. That makes it quick to create and throw away, so it is ideal for local development and CI without any cloud infrastructure.

## Getting Started

```bash
cd cluster
make start
```

`make start` creates the kind cluster (with the repo bind mounted at `/repo`), installs ArgoCD, registers the app of apps, and builds the images. ArgoCD then syncs the Helm chart into the `store` namespace.

Once it settles, the frontend is served at `http://localhost:3000`, the backend at `http://localhost:8080`, and the ArgoCD UI at `http://localhost:8081` (log in as `admin`; print the password with `make argocd-password`).

Useful targets include `make stop`, `make status`, `make rebuild-apps`, `make view` (k9s), and `make events`.

## How It Works

```mermaid
flowchart TB
    agcli(["ArgoCD CLI<br/>make start"])
    skcli(["Skaffold CLI<br/>make dev"])
    repo[("Git Repo<br/>file:///repo")]
    localfs[/"Local Filesystem<br/>charts/store"/]

    subgraph argo["ArgoCD"]
        argocd{{"ArgoCD Server"}}
        root["root Application<br/>app of apps"]
        storeApp["store Application"]
    end
    skaffold{{"Skaffold"}}
    subgraph nsstore["namespace store"]
        sfe["frontend"]
        sbe["backend"]
    end
    subgraph nsdev["namespace dev-kavi"]
        dfe["frontend"]
        dbe["backend"]
    end

    agcli --> argocd
    skcli --> skaffold
    repo -->|"reads HEAD"| argocd
    argocd --> root --> storeApp
    localfs --> skaffold
    storeApp ==>|"values-store.yaml"| nsstore
    skaffold ==>|"values-dev.yaml"| nsdev

    classDef devCls fill:#4f46e5,stroke:#312e81,color:#ffffff
    classDef repoCls fill:#f59e0b,stroke:#92400e,color:#1c1917
    classDef localfsCls fill:#10b981,stroke:#065f46,color:#ffffff
    classDef ctrlCls fill:#ef4444,stroke:#7f1d1d,color:#ffffff
    classDef argoAppCls fill:#fee2e2,stroke:#b91c1c,color:#7f1d1d
    classDef podCls fill:#ecfeff,stroke:#155e75,color:#0f172a

    class agcli,skcli devCls
    class repo repoCls
    class localfs localfsCls
    class argocd,skaffold ctrlCls
    class root,storeApp argoAppCls
    class sfe,sbe,dfe,dbe podCls

    style argo fill:#fef2f2,stroke:#ef4444,color:#7f1d1d
    style nsstore fill:#eff6ff,stroke:#3b82f6,color:#1e3a8a
    style nsdev fill:#f0fdf4,stroke:#22c55e,color:#14532d
```

## How Values Are Inherited And Passed Through

Both paths render the same chart. Chart defaults are inherited first, an environment values file overrides them next, and the CLI layer wins last. Skaffold also injects a freshly built image tag so its builds never collide with the ArgoCD deployment. You can use `helm template -f` to inspect rendered output for either path, but running `helm upgrade --set ...` directly against either release will be overwritten — ArgoCD resyncs from git on the next reconcile, and Skaffold redeploys on the next file change.

```mermaid
flowchart LR
    subgraph defaults["Chart Defaults"]
        v["values.yaml<br/>ClusterIP · tag local · Never"]
    end

    subgraph envs["Environment Values"]
        vs["values-store.yaml<br/>NodePort 30080 / 30300"]
        vd["values-dev.yaml<br/>ClusterIP"]
    end

    subgraph clis["CLI Layer (wins last)"]
        argocli["ArgoCD<br/>helm.valueFiles"]
        skcli["Skaffold<br/>setValueTemplates<br/>image.tag = dev-&lt;hash&gt;"]
    end

    helmtemplate["helm template -f<br/>(inspect only — does not deploy)"]

    v ==> vs ==> argocli ==> storeOut[["store release"]]
    v ==> vd ==> skcli ==> devOut[["dev-kavi release"]]
    helmtemplate -.->|"renders without deploying"| storeOut
    helmtemplate -.->|"renders without deploying"| devOut

    classDef defCls fill:#e0e7ff,stroke:#4338ca,color:#1e1b4b
    classDef envCls fill:#fef3c7,stroke:#b45309,color:#451a03
    classDef cliCls fill:#dcfce7,stroke:#15803d,color:#052e16
    classDef helmCls fill:#ccfbf1,stroke:#0f766e,color:#134e4a
    classDef outCls fill:#0ea5e9,stroke:#075985,color:#ffffff

    class v defCls
    class vs,vd envCls
    class argocli,skcli cliCls
    class helmtemplate helmCls
    class storeOut,devOut outCls

    style defaults fill:#f5f3ff,stroke:#a5b4fc,color:#312e81
    style envs fill:#fffbeb,stroke:#fcd34d,color:#78350f
    style clis fill:#f0fdf4,stroke:#86efac,color:#14532d
```

## Local Development With Skaffold

```bash
cd cluster
make dev
```

`make dev` builds both images, loads them into the kind node, and deploys the chart into the `dev-kavi` namespace using `values-dev.yaml`. Skaffold watches for changes and port forwards the frontend to `http://localhost:3001` and the backend to `http://localhost:8090`, so it runs beside the ArgoCD managed `store` app without clashing. Tear it down with `make dev-delete`.

## Port Assignments

| Namespace | Service | Container Port | Host URL | Exposure |
|-----------|---------|----------------|----------|----------|
| store | frontend | 3000 | http://localhost:3000 | NodePort 30300 |
| store | backend | 8080 | http://localhost:8080 | NodePort 30080 |
| argocd | argocd-server | 8080 | http://localhost:8081 | NodePort 32080 |
| dev-kavi | frontend | 3000 | http://localhost:3001 | Skaffold port forward |
| dev-kavi | backend | 8080 | http://localhost:8090 | Skaffold port forward |

## Skaffold vs Helm

**Helm** is a packaging and deployment tool for Kubernetes manifests. **Skaffold** is a development workflow automation tool that handles build → push → deploy in a loop.

| | Helm | Skaffold |
|---|---|---|
| Primary purpose | Package & deploy K8s apps | Automate dev/CI workflows |
| Core feature | Templating + release management | Continuous build-deploy loop |
| Watches for changes | No | Yes (file watcher) |
| Builds images | No | Yes (Docker, Buildpacks, Jib) |
| Rollbacks | Yes (built-in) | No |
| Release versioning | Yes | No |
| Best for | Packaging, production deploys | Inner dev loop, CI pipelines |
| Config file | `values.yaml` | `skaffold.yaml` |

**Helm** is about _what_ gets deployed: it templates Kubernetes YAML with variables, manages releases (install, upgrade, rollback), packages charts for sharing, and tracks deployment history.

**Skaffold** is about _how_ you develop and ship: it watches source code for changes, rebuilds images automatically on save, redeploys to the cluster instantly, and streams logs back to your terminal.

In this repo Skaffold drives Helm — it calls `helm upgrade` under the hood using `charts/store`, so you get Helm's templating for free while Skaffold handles the dev loop.
