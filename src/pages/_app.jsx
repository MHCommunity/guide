import { Layout } from '@/components/Layout';
import '@/styles/global.css';
import { slugifyWithCounter } from '@/lib/slugify.mjs';
import 'focus-visible';
import Head from 'next/head';
import { useRouter } from 'next/router';

import {
  absoluteUrl,
  DEFAULT_DESCRIPTION,
  DEFAULT_IMAGE,
  isErrorRoute,
  isIndexable,
  SITE_NAME,
  SITE_URL,
} from '@/lib/seo.mjs';

function getNodeText(node) {
  let text = '';
  for (let child of node.children ?? []) {
    if (typeof child === 'string') {
      text += child;
    }
    text += getNodeText(child);
  }
  return text;
}

function collectHeadings(nodes, slugify = slugifyWithCounter()) {
  let sections = [];

  for (let node of nodes) {
    if (node.name === 'h2' || node.name === 'h3') {
      let title = getNodeText(node);
      if (title) {
        let id = slugify(title);
        node.attributes.id = id;
        if (node.name === 'h3') {
          if (!sections[sections.length - 1]) {
            throw new Error('Cannot add `h3` to table of contents without a preceding `h2`');
          }
          sections[sections.length - 1].children.push({
            ...node.attributes,
            title,
          });
        } else {
          sections.push({ ...node.attributes, title, children: [] });
        }
      }
    }

    sections.push(...collectHeadings(node.children ?? [], slugify));
  }

  return sections;
}

function buildStructuredData({ path, title, pageTitle, description, image }) {
  let url = absoluteUrl(path);
  let website = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: SITE_NAME,
    inLanguage: 'en',
  };

  if (path === '/') {
    return { '@context': 'https://schema.org', ...website, description };
  }

  // No middle crumb for the nav section: sections have no landing page of their own.
  let breadcrumbs = [
    { name: 'Home', url: `${SITE_URL}/` },
    { name: title, url },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      website,
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        url,
        headline: pageTitle,
        description,
        image,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntityOfPage: url,
        about: { '@type': 'VideoGame', name: 'MouseHunt', url: 'https://www.mousehuntgame.com/' },
        author: { '@type': 'Organization', name: 'MouseHunt Community', url: 'https://github.com/MHCommunity' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          item: crumb.url,
        })),
      },
    ],
  };
}

export default function App({ Component, pageProps }) {
  let router = useRouter();
  let frontmatter = pageProps.markdoc?.frontmatter ?? {};
  let path = router.pathname;
  let title = frontmatter.title;
  let pageTitle = frontmatter.pageTitle || (title ? `${title} - ${SITE_NAME}` : SITE_NAME);
  let description = frontmatter.description || DEFAULT_DESCRIPTION;
  let tableOfContents = pageProps.markdoc?.content ? collectHeadings(pageProps.markdoc.content) : [];
  let image = absoluteUrl(frontmatter.socialImage || DEFAULT_IMAGE);
  let canonical = absoluteUrl(path);
  let indexable = isIndexable(path, frontmatter);
  let errorPage = isErrorRoute(path);
  let structuredData = indexable && title ? buildStructuredData({ path, title, pageTitle, description, image }) : null;

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={description} />
        <meta name="robots" content={indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow'} />
        {!errorPage && <link rel="canonical" href={canonical} />}

        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:locale" content="en_US" />
        <meta property="og:type" content={path === '/' ? 'website' : 'article'} />
        {!errorPage && <meta property="og:url" content={canonical} />}
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={image} />
        <meta property="og:image:alt" content={title || SITE_NAME} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={image} />

        {structuredData && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
          />
        )}
      </Head>
      <Layout title={title} tableOfContents={tableOfContents}>
        <Component {...pageProps} />
      </Layout>
    </>
  );
}
