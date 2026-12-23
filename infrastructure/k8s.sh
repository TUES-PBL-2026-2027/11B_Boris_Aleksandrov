#!/bin/sh
# Runs CallNine in a toy Kubernetes (kind) on this laptop: http://localhost:8090
#   ./infrastructure/k8s.sh up              make the cluster and run the code from this folder
#   ./infrastructure/k8s.sh deploy <tag>    run the images the robot (CI) made for this commit
#   ./infrastructure/k8s.sh delete          throw the cluster away, with its database
set -eu # stop at the first mistake
cd "$(dirname "$0")/.."
registry=ghcr.io/tues-pbl-2026-2027/11b_boris_aleksandrov

# Short name for "kubectl, talking to our cluster and our namespace".
kube() { kubectl --context kind-callnine -n callnine "$@"; }

make_cluster() {
    if kind get clusters 2> /dev/null | grep -qx callnine; then return; fi
    kind create cluster --config k8s/kind.yaml --wait 120s
}

# Takes the two passwords from .env.school and puts them in the Secret.
# They go straight from the file to the cluster, never through the command line or Git.
save_passwords() {
    ./infrastructure/passwords.sh
    kube apply -f k8s/namespace.yaml
    grep -E '^(SCHOOL_DB_PASSWORD|STAFF_PASSWORD)=' .env.school \
        | kube create secret generic callnine-secrets --from-env-file=/dev/stdin --dry-run=client -o yaml \
        | kube apply -f -
}

build_images() {
    export IMAGE_TAG="$1"
    docker compose --env-file .env.school build api web
    kind load docker-image --name callnine "$registry-api:$1" "$registry-web:$1"
}

deploy() {
    # 1. Join all files of k8s/. 2. Write the new version instead of "latest". 3. Give them to Kubernetes.
    kubectl kustomize k8s | sed "s|\($registry-[a-z]*\):latest|\1:$1|" | kube apply -f -
    # Wait until every part says it is ready.
    for part in statefulset/db deployment/api deployment/web deployment/gateway; do
        kube rollout status "$part" --timeout=300s
    done
    echo "Version $1 is on http://localhost:8090"
}

case "${1:-}" in
up)
    # A new name every time, so Kubernetes sees a change and swaps the pods.
    version=dev-$(date +%Y%m%d%H%M%S)
    make_cluster
    save_passwords
    build_images "$version"
    deploy "$version" ;;
deploy)
    deploy "${2:?Which tag? For example the SHA of a commit on main}" ;;
delete)
    kind delete cluster --name callnine ;;
*)
    echo "Usage: $0 up | deploy <tag> | delete" >&2
    exit 1 ;;
esac
