# Security Policy

## Supported Versions

Security updates are provided for the most recently released version only.

## Reporting a Vulnerability

Please do **not** report security vulnerabilities through public issues. Report them privately by email to **code@jkaindl.de** (PGP-encrypted mail is welcome). You will receive a prompt acknowledgement and updates as the fix progresses.

## Data Handling / Scope

DrawPad is a fully local plugin:

- **No network access.** The plugin makes no outbound requests.
- **No telemetry, no analytics, no remote logging.**
- **Writes** sketch files (`.svg`) to the attachment folder of your vault and a link into the note you are in, and only when you draw and save. It reads a sketch when you open it for further drawing, and the SVG files embedded in an open note to see which of them are DrawPad sketches (for the pen button).
- **Reads files from other hands carefully.** A sketch that was changed elsewhere is checked before it is used; an unknown file is never overwritten and is shown only as a picture, never as part of the page.
- **Stores** its settings (`data.json`). Device-bound values (finger setting, whether a pen was seen, whether the pen reports only one pressure value) stay in the local storage of the device and do not sync. Only if you switch on *Record pressure samples* does it write pressure, pointer type and duration of each stroke to a file in the plugin folder, without coordinates.

If you have questions about the plugin's data handling beyond what is described here, the same private contact applies.
