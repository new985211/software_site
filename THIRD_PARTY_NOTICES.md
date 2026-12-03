# Third-Party Notices

software_site is distributed under the MIT License (see `LICENSE`). It bundles
or depends on the following third-party components. Each component remains
under its own license; the license text shipped with the corresponding
package or repository governs.

## Vendored source

| Component | Version / location | License | Source |
|---|---|---|---|
| PyMySQL | `vendor/pymysql/` | MIT | https://github.com/PyMySQL/PyMySQL |

The PyMySQL license text is included at `vendor/pymysql/LICENSE`.

## Python runtime dependencies

Declared in `requirements.txt` and `requirements-extra.txt`:

| Component | License | Source |
|---|---|---|
| FastAPI | MIT | https://github.com/fastapi/fastapi |
| Starlette | BSD-3-Clause | https://github.com/encode/starlette |
| Uvicorn | BSD-3-Clause | https://github.com/encode/uvicorn |
| Jinja2 | BSD-3-Clause | https://github.com/pallets/jinja |
| Markdown | BSD-3-Clause | https://github.com/Python-Markdown/markdown |
| python-multipart | Apache-2.0 | https://github.com/Kludex/python-multipart |
| pydantic | MIT | https://github.com/pydantic/pydantic |
| psycopg2-binary | LGPL-3.0-or-later (with exceptions) | https://github.com/psycopg/psycopg2 |
| cryptography | Apache-2.0 OR BSD-3-Clause | https://github.com/pyca/cryptography |
| mammoth | BSD-2-Clause | https://github.com/mwilliamson/python-mammoth |
| cobble | See the package metadata | https://pypi.org/project/cobble/ |

## Front-end

The site ships no third-party JavaScript or CSS from external CDNs. All
styles, scripts, icons, and fonts used by the application are part of this
repository or are rendered by the browser's system fonts.
