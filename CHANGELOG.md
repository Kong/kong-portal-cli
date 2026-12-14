# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.7.0] - 2026-12-14
### Changed
- Require Node >= 20.19.0 (chokidar 6 drops support for earlier 20.x releases)
- Bump runtime dependencies: axios from 1.20.0 to 1.22.0, chokidar from 4.0.3 to 6.0.1, clipanion from 2.6.2 to 3.2.1, fs-extra from 11.4.0 to 11.4.1, isbinaryfile from 4.0.10 to 5.0.7, js-yaml from 4.3.2 to 5.6.0, upath from 1.2.0 to 3.0.8
- Migrate commands to the clipanion 3 API; the CLI surface is unchanged
- Parse `cli.conf.yaml` with the YAML 1.1 schema so merge keys and scalar handling match js-yaml 4
- Replace `crypto-promise` and `recursive-readdir-async` with `node:crypto` and an internal directory walker
- Publish only `bin`, `README.md`, and `LICENSE` via the new `files` allowlist, down from 57 files to 24 in the packed artifact
### Fixed
- `npm audit` is back to 0 vulnerabilities, including the `follow-redirects` credential-leak advisories in the axios dependency tree

## [3.6.4] - 2026-11-03
### Fixed
- Resolve all 63 open Dependabot alerts: bump axios from 0.28.1 to 1.20.0, js-yaml from 3.13.1 to 4.3.2, chokidar from 3.0.1 to 4.0.3, fs-extra from 8.0.1 to 11.4.0, ora from 3.4.0 to 5.4.1, tap from 16.3.8 to 21.1.0, and typescript from 4.7.4 to 5.9.3; drop unused body-parser and chalk
### Changed
- Require Node >= 20 (CI matrix is now 20/22/24)
- `portal config` no longer quotes scalars that don't need quoting (js-yaml 4 output style)

## [3.6.3] - 2024-05-09
### Fixed
- Bump axios minimum version from 0.27.1 to 0.28.1

## [3.6.2] - 2023-08-25
### Fixed
- Bump tap from 15.1.5 to 16.3.8

## [3.6.1] - 2023-03-30
### Fixed
- Fix issue with `sync` command `--ignore-specs` flag where all remaining files were ignored after ignoring specs

## [3.6.0] - 2023-01-23
### Added
- Add new command `sync` to compare local and remote files when deploying

### Changed
- Update `wipe` command to use the `fields` query param if available

## [3.5.0] - 2022-11-15
### Added
- Add conf variable `max_content_length_mb` for adjusting the allowed content length in request bodies

## [3.4.0] - 2022-07-11
### Added
- Add env variable `KONG_ADMIN_TOKEN_FILE` for loading Kong Admin Token from file path
- Log errors from response when uploading or deleting remote files

## [3.3.1] - 2021-12-03
### Fixed
- Use HTTP keep-alive to improve performance

## [3.3.0] - 2021-11-08
### Added
- Add new command `init` to initialize a local workspace with a default cli.conf.yaml configuration file
- Add new option `-S/--skip-path` to skip files and directories that match the given path

## [3.2.1] - 2021-11-05
### Fixed
- Bump glob-parent from 5.0.0 to 5.1.2
- Bump axios from 0.19.2 to 0.21.2
- Bump lodash from 4.17.15 to 4.17.21

## [3.2.0] - 2021-07-14
### Changed
- File size limit for uploaded files set to 10MB

### Fixed
- Deploy script terminates with exit code 1 when an error occurs

## [3.1.0] - 2020-06-15
### Added
- View version with `-v`
- Self-signed SSL cert support with `--disable-ssl-verification`
- Ignore specs directory for better CI/CD use with `--ignore-specs`

### Changed
- Improved help text with help on each command

## [3.0.1] - 2020-04-24
### Changed
- Improve error for workspace folder not found

### Fixed
- Non-default workspace not working correctly in 3.0.0

## [3.0.0] - 2020-04-16
### Changed
- Code refactor
- CLI copy updates

### Fixed
- Better support for large file count
- Config command shows all config files

## [2.0.0] - 2020-01-21
### Added
- Binary assets now converted to base64 strings on deploy.

### Changed
- By default base64 converted assets are converted to binary on fetch (keep previous behavior with `--keep-encode`).

- By default deploy wipes all upstream files first (preserve upstream files not found locally with `--preserve`)

### Fixed
- Support for large file count

## [1.0.0] - 2019-06-20
- Initial release

[1.0.0]: https://github.com/kong/kong-portal-cli/releases/tag/v0.0.1
[3.1.0]: https://github.com/kong/kong-portal-cli/releases/tag/v0.0.1
