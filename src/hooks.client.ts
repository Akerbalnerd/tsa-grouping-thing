import { dev } from '$app/environment';
import {
	addIntegration,
	handleErrorWithSentry,
	init,
	lazyLoadIntegration,
} from '@sentry/sveltekit';

if (!dev) {
	init({
		dsn: 'https://0c7f0ce6a3dd0adedc74dfa71107da37@o4504343003791360.ingest.us.sentry.io/4507561453748224',
		tracesSampleRate: 1,

		// Record 10% of sessions, and every session that hits an error.
		replaysSessionSampleRate: 0.1,
		replaysOnErrorSampleRate: 1,
	});

	// Session Replay is the biggest part of Sentry (~50 KB gzipped). Load it
	// from Sentry's CDN after the page is up instead of in the main bundle, so
	// it doesn't slow down the first load.
	const loadReplay = () =>
		lazyLoadIntegration('replayIntegration')
			.then((replayIntegration) => addIntegration(replayIntegration()))
			.catch(() => {
				// Blocked by an ad blocker or offline; the app works without it.
			});
	if (document.readyState === 'complete') loadReplay();
	else window.addEventListener('load', loadReplay, { once: true });
}

// If you have a custom error handler, pass it to `handleErrorWithSentry`
export const handleError = handleErrorWithSentry();
