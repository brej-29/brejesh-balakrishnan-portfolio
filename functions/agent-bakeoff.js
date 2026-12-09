// Cloudflare Pages Function: hands /agent-bakeoff and everything under it to the separate agent-bakeoff Worker.
// Until the BAKEOFF service binding is added in the Pages settings, requests fall through to this site unchanged.
export const onRequest = ({ request, env, next }) => (env.BAKEOFF ? env.BAKEOFF.fetch(request) : next());
