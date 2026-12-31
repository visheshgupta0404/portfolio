/** The short address (visheshgupta.pages.dev). It holds no copy of the site: every request goes to the real Worker, "portfolio". */
const HOST = 'visheshgupta.pages.dev';

export default {
  fetch(req, env) {
    const url = new URL(req.url);
    // Each publish also gets a long address of its own: send those to the short one, so the site has one name.
    if (url.hostname !== HOST && url.hostname.endsWith('.pages.dev')) {
      return new Response(null, { status: 308, headers: { Location: `https://${HOST}${url.pathname}${url.search}`, 'X-Robots-Tag': 'noindex' } });
    }
    return env.SITE.fetch(req);
  },
};
