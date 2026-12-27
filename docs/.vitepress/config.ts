import { defineConfig } from 'vitepress';

export default defineConfig({
	lang: 'en-US',
	title: 'JHS TSA Teaming Site Guide',
	cleanUrls: true,
	// The practice setup page links to localhost on purpose.
	ignoreDeadLinks: 'localhostLinks',
	themeConfig: {
		socialLinks: [
			{
				icon: 'github',
				link: 'https://github.com/HarryAllen1/tsa-grouping-thing',
			},
		],
		editLink: {
			pattern:
				'https://github.com/HarryAllen1/tsa-grouping-thing/edit/main/docs/:path',
			text: 'Edit this page on GitHub',
		},
		search: {
			provider: 'local',
		},
		sidebar: [
			{
				text: 'Home',
				link: '/',
			},
			{
				text: 'For the Maintainer',
				items: [
					{ text: 'Start Here', link: '/maintainer/start-here' },
					{ text: 'How the Site Works', link: '/maintainer/how-it-works' },
					{ text: 'Practice Setup', link: '/maintainer/setup' },
					{ text: 'Making Changes', link: '/maintainer/making-changes' },
					{ text: 'Going Live', link: '/maintainer/going-live' },
					{ text: 'Where Everything Is', link: '/maintainer/code-map' },
					{ text: 'The Data', link: '/maintainer/data' },
					{
						text: 'When Something Breaks',
						link: '/maintainer/troubleshooting',
					},
				],
			},
			{
				text: 'Member Pages',
				items: [
					{
						text: 'Signing In',
						link: '/member/signing-in',
					},
					{
						text: 'Teams',
						link: '/member/teams',
					},
					{
						text: 'Choosing Events',
						link: '/member/signup',
					},
					{
						text: 'Results',
						link: '/member/results',
					},
					{
						text: 'State Schedule',
						link: '/member/state-schedule',
					},
					{
						text: 'Statistics',
						link: '/member/stats',
					},
					{
						text: 'Changing the Look',
						link: '/member/theming',
					},
				],
			},
			{
				text: 'Admin Pages',
				items: [
					{
						text: 'Year Timeline',
						link: '/admin/timeline',
					},
					{
						text: 'Overview',
						link: '/admin/overview',
					},
					{
						text: 'Teams',
						link: '/admin/teams',
					},
					{
						text: 'Members',
						link: '/admin/members',
					},
					{
						text: 'Dues and Reminders',
						link: '/admin/dues-and-reminders',
					},
					{
						text: 'Submissions',
						link: '/admin/submissions',
					},
					{
						text: 'Results',
						link: '/admin/results',
					},
					{
						text: 'State Schedule',
						link: '/admin/state-schedule',
					},
					{
						text: 'Rooming',
						link: '/admin/rooming',
					},
					{
						text: 'Cardboard Boat',
						link: '/admin/cardboard-boat',
					},
					{
						text: 'Registration',
						link: '/admin/registration',
					},
					{
						text: 'Resetting the Site',
						link: '/admin/resetting',
					},
					{
						text: 'Backups',
						link: '/admin/backups',
					},
					{
						text: 'Event Logs',
						link: '/admin/logs',
					},
					{
						text: 'Check-ins',
						link: '/admin/checkins',
					},
					{
						text: 'Weird Quirks',
						link: '/admin/quirks',
					},
				],
			},
		],
	},
});
