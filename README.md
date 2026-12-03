# Pass the Aux

A local, shared-device music ranking and challenge website for a college final project.

## Run locally

Use Node.js 24 and npm. From the repository root:

```sh
npm ci
npm start
```

Open <http://localhost:3000>. Set the `PORT` environment variable to use another port.

## Deploy Stage 1

Import the GitHub repository into a Vercel **Hobby** project. Use the repository root, the detected Express framework preset, and the `main` production branch. Express detection uses the root `server.js` and Vercel serves assets from `public/`. Leave the build and output settings at their defaults. Stage 1 requires no environment variables. After deploying, open the Vercel URL and use [TESTING.md](TESTING.md) for the deployed checks.

## Stage 1 status

The dashboard, section navigation, six mode selectors, and game setup preview are implemented. History and profile panels display labeled examples. The gallery describes where shared-device results will appear.

Later stages cover API routes and input validation, the music catalog and filters, playable modes, YouTube links, saved rankings and history, and calculated listener profiles and compatibility statistics. Artist drafting and playable tournaments are optional.
