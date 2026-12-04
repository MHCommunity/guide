# MouseHunt Essentials Guide

**NOTE:** This guide is currently under development, please do not consider it as a finalised product. All feedback & contributions are appreciated.

This is a refresh of the guides for [MouseHunt](https://mousehuntgames.com) written by a group of community volunteers.

## Contributing

Most of the project maintainers can be contacted at [Discord](https://discord.gg/mousehunt).
You can help improve the content via pull requests on Github, which can then be reviewed & approved.  
For issues or questions regarding specific sections, you can contact:

- Kuh: The main guide and general questions
- Mellon: weapons appendix and general things
- You? (if you want to help out)
- [CONTRIBUTING.md](CONTRIBUTING.md) for more information.

## Development

Requires Node.js 22 or newer.

```shell
npm install
npm run dev      # http://localhost:3000
npm run build    # also writes public/sitemap.xml and public/robots.txt
npm run export   # static build into out/
npm run check    # what CI runs: oxlint, markdownlint, oxfmt --check, asset/link checker
npm run format   # format with oxfmt
```

Set `NEXT_PUBLIC_SITE_URL` (see `.env.example`) if the site is served from somewhere other than `https://guide.mouse.rip`.

### Linking to mouse.rip

Mice, items and locations in the rank guides link to their pages on [mouse.rip](https://mouse.rip). After adding or editing a page, run:

```shell
npm run links -- --dry-run   # show what would be linked
npm run links                # add the links
```

It links the first mention of each mouse, item or location on a page and leaves existing links alone, so it's safe to re-run. Location cards (`{% location %}`) link to mouse.rip automatically.

## Acknowledgements

Special thanks to all who have helped; contributors, Discord community members, everyone else.

This guide was inspired by [Mousehunt Basics](https://mousehuntbasics.wordpress.com/) by Phil & [Mozka's Definite MouseHunt Guide](https://adefinitivemhguide.wordpress.com/).

## Disclaimer

This is a guide for the game MouseHunt. The words wouldn’t make sense if you don’t play the game. If you somehow got here without knowing [MouseHunt](https://mousehuntgame.com), go try it out!

All MouseHunt images included here are the properties of [HitGrab Inc](https://hitgrab.com/).
