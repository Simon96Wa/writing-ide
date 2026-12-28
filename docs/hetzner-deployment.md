# Hetzner release deployment

The production script supplied for this project checks out and builds on the server, switches a symlink, restarts the backend and rolls back if the health check fails. The proposed update is in [`deploy/writing-ide-deploy`](../deploy/writing-ide-deploy); it is not installed on the server by this repository or by the workflow.

Before enabling automatic deployment, compare that file with the actual `/usr/local/sbin/writing-ide-deploy` on the server and install the reviewed update as a root-owned executable. It changes the build command to `npm run build:release -- "$version"`. Its optional second argument checks that the tag resolves to the commit tested by GitHub; for automated deployments it also requires the active commit to be an ancestor of the new one. `check` and `rollback` remain manual. The updated script requires the release tag to contain the release-build script in this repository. A manual deployment can still be started with `sudo /usr/local/sbin/writing-ide-deploy v1.2.3`.

The workflow's deploy job is disabled unless the GitHub Actions repository variable `WRITINGI_AUTO_DEPLOY` is set to `true`. To enable it, first configure a dedicated SSH login that can execute `sudo -n /usr/local/sbin/writing-ide-deploy <tag> <commit>` without an interactive password, with the narrowest server-side permissions available. Restrict its SSH key and sudo access to the deployment command; do not grant unrestricted root access. Then configure these repository Actions settings:

- Variables `HETZNER_SSH_HOST` and `HETZNER_SSH_USER`; optionally `HETZNER_SSH_PORT` (defaults to 22).
- Secrets `HETZNER_SSH_PRIVATE_KEY` and `HETZNER_SSH_KNOWN_HOSTS`. Verify the server's SSH host key through a trusted channel before storing its known-hosts entry; for a non-default port use the OpenSSH `[host]:port` format.
- After the server script, SSH access and the settings above have been verified, set variable `WRITINGI_AUTO_DEPLOY` to `true`.

After the build job succeeds, the deploy job passes the release tag and tested commit over SSH. The server independently fetches the tag and builds it; the Actions artifact is not used for production. A moved tag, an older or unrelated automated deployment, a failed build or a failed health check prevents successful activation. Do not rerun an old release to roll back: use the server's manual `rollback` command. The server script accepts stable `vX.Y.Z` tags only; prerelease builds can be created as artifacts but are not automatically deployed by this workflow.

This process has not been tested against the actual server. Confirm SSH access, the root-owned script, the service and health checks before enabling it. An already installed PWA may continue showing its old version until the user accepts the app update and reloads.
