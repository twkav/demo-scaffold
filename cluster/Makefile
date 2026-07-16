.PHONY: start stop status deploy-argocd apply-namespaces deploy-apps create-env-secret rebuild-apps view events sync argocd-password dev dev-run dev-delete

CLUSTER_NAME := cluster

start: stop
	kind create cluster --name $(CLUSTER_NAME) --config kind-config.yaml
	make deploy-argocd
	make create-env-secret
	make deploy-apps
	make rebuild-apps

stop:
	kubectl config set-context kind-cluster
	# argo-cd is the only helm release; the store app is ArgoCD-managed and dies with the cluster.
	-helm uninstall argo-cd --namespace argocd
	kind delete cluster --name $(CLUSTER_NAME)

status:
	kind get clusters
	kubectl cluster-info --context kind-$(CLUSTER_NAME)
	kubectl get nodes

deploy-argocd: apply-namespaces
	helm repo add argo https://argoproj.github.io/argo-helm
	helm repo update
	helm upgrade --install argo-cd argo/argo-cd \
		--namespace argocd \
		--version 9.7.0 \
		--values argocd-values.yaml \
		--wait --timeout 5m

# Register the app-of-apps; ArgoCD then installs the store app from file:///repo.
deploy-apps:
	kubectl apply -f argocd-apps/root.yaml

apply-namespaces:
	kubectl apply -f namespaces/

# Optional local secrets for the store app, sourced from a .env file.
# The demo backend needs none, so this is a no-op when .env is absent.
create-env-secret:
	@if [ -f .env ]; then \
		kubectl create secret generic store-env \
			--from-env-file=.env \
			--namespace store \
			--dry-run=client -o yaml | kubectl apply -f - ; \
	else \
		echo "no .env file — skipping store-env secret"; \
	fi

# Build the locally-developed images and side-load them into the kind node.
# Needed after every `make start` — kind-loaded images vanish with the node.
rebuild-apps:
	docker build -t store-backend:local backend
	kind load docker-image store-backend:local --name $(CLUSTER_NAME)
	docker build -t store-frontend:local frontend
	kind load docker-image store-frontend:local --name $(CLUSTER_NAME)
	-kubectl --context kind-$(CLUSTER_NAME) -n store rollout restart deployment/frontend deployment/backend

view:
	k9s --context kind-cluster --all-namespaces

events:
	watch -n 2 "kubectl get events --all-namespaces --sort-by='.lastTimestamp'"

sync:
	helmfile apply

argocd-password:
	kubectl --namespace argocd get secret argocd-initial-admin-secret \
		-o jsonpath="{.data.password}" | base64 -d && echo

# Skaffold: build + deploy the dev-kavi overlay for local iteration.
# `dev` watches and rebuilds on change; `dev-run` is a one-shot deploy.
dev:
	skaffold dev

dev-run:
	skaffold run

dev-delete:
	skaffold delete
