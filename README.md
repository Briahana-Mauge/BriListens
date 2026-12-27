# BriListens

A public, living catalogue of the CDs in my collection.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Firebase values.
3. `npm run dev`

## Test the database rules

Needs Java. Run `npm run test:rules`. If Java was unpacked into `~/.local/jdk-25`, first run:

```bash
export JAVA_HOME="$HOME/.local/jdk-25/Contents/Home" PATH="$HOME/.local/jdk-25/Contents/Home/bin:$PATH"
```
