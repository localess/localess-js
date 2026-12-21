import type { ContentRichText } from '@localess/model';

import type { FixtureDocument } from '../types.mts';
import { IDS } from './ids.mts';
import type { Page } from './schemas.mts';

function text(value: string, marks?: ContentRichText['marks']): ContentRichText {
  return marks ? { type: 'text', text: value, marks } : { type: 'text', text: value };
}

function paragraph(...content: ContentRichText[]): ContentRichText {
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function list(type: 'orderedList' | 'bulletList', ...items: string[]): ContentRichText {
  return {
    type,
    ...(type === 'orderedList' ? { attrs: { start: 1 } } : {}),
    content: items.map(item => ({ type: 'listItem', content: [paragraph(text(item))] })),
  };
}

/** Every node and mark the playgrounds' rich text renders, as in the Localess demo space's Home page. */
export const richText: ContentRichText = {
  type: 'doc',
  content: [
    ...[1, 2, 3, 4, 5, 6].map(level => ({ type: 'heading', attrs: { level }, content: [text(`H${level}`)] })),
    paragraph(text('paragraph')),
    paragraph(text('Bold', [{ type: 'bold' }])),
    paragraph(text('Italic', [{ type: 'italic' }])),
    paragraph(text('Strike', [{ type: 'strike' }])),
    paragraph(text('Underline', [{ type: 'underline' }])),
    paragraph(text('Code is Here', [{ type: 'code' }])),
    paragraph(),
    paragraph(text('Ordered List')),
    list('orderedList', 'First', 'Second'),
    paragraph(text('Bullet List')),
    list('bulletList', 'First', 'Second'),
    { type: 'codeBlock', attrs: {}, content: [text('This is Code Block')] },
  ],
};

const COPY: Record<string, { title: string; description: string }> = {
  en: {
    title: 'Hello World',
    description:
      'This Hello World application demonstrates a basic integration with the Localess API, showcasing how to connect to the service, send a request, and process a simple response.\n\nIn this example, the application sends a request to the Localess API to fetch a localized version of the "Hello, World!" message. The response is then displayed in the application, illustrating how dynamic, locale-based content can be retrieved and rendered.\n\nThis simple app is ideal for developers who are new to Localess and want a quick, functional example of how to start working with the platform.',
  },
  de: {
    title: 'Hallo Welt',
    description:
      'Diese „Hello World“-Anwendung demonstriert eine grundlegende Integration mit der Localess-API. Sie zeigt, wie man sich mit dem Dienst verbindet, eine Anfrage sendet und eine einfache Antwort verarbeitet.\n\nIn diesem Beispiel sendet die Anwendung eine Anfrage an die Localess-API, um eine lokalisierte Version der „Hello, World!“-Nachricht abzurufen. Die Antwort wird anschließend in der Anwendung angezeigt und veranschaulicht, wie dynamische, länderspezifische Inhalte abgerufen und dargestellt werden können.\n\nDiese einfache App eignet sich ideal für Entwickler, die Localess noch nicht kennen und ein schnelles, funktionales Beispiel für den Einstieg in die Plattform suchen.',
  },
  ro: {
    title: 'Salut Lume',
    description:
      'Această aplicație Hello World demonstrează o integrare de bază cu API-ul Localess, arătând cum să vă conectați la serviciu, să trimiteți o solicitare și să procesați un răspuns simplu.\n\nÎn acest exemplu, aplicația trimite o solicitare către API-ul Localess pentru a prelua o versiune localizată a „Hello, World!” mesaj. Răspunsul este apoi afișat în aplicație, ilustrând modul în care conținutul dinamic, bazat pe locale, poate fi preluat și redat.\n\nAceastă aplicație simplă este ideală pentru dezvoltatorii care sunt noi în Localess și doresc un exemplu rapid și funcțional despre cum să începeți să lucrați cu platforma.',
  },
  ru: {
    title: 'Привет, мир',
    description:
      'Это приложение Hello World демонстрирует базовую интеграцию с Localess API, показывая, как подключиться к службе, отправить запрос и обработать простой ответ.\n\nВ этом примере приложение отправляет запрос в Localess API для получения локализованной версии сообщения «Hello, World!». Затем ответ отображается в приложении, иллюстрируя, как можно извлекать и отображать динамический контент на основе локали.\n\nЭто простое приложение идеально подходит для разработчиков, которые впервые работают с Localess и хотят получить быстрый и функциональный пример того, как начать работать с платформой.',
  },
  fr: {
    title: 'Bonjour le monde',
    description:
      "Cette application Hello World illustre une intégration basique avec l'API Localess, montrant comment se connecter au service, envoyer une requête et traiter une réponse simple.\n\nDans cet exemple, l'application envoie une requête à l'API Localess pour récupérer une version localisée du message « Hello, World !». La réponse s'affiche ensuite dans l'application, illustrant la récupération et le rendu de contenu dynamique et local.\n\nCette application simple est idéale pour les développeurs qui découvrent Localess et souhaitent un exemple rapide et fonctionnel pour commencer à utiliser la plateforme.",
  },
  es: {
    title: 'Hola Mundo',
    description:
      'Esta aplicación "Hola Mundo" demuestra una integración básica con la API de Localess, mostrando cómo conectarse al servicio, enviar una solicitud y procesar una respuesta simple.\n\nEn este ejemplo, la aplicación envía una solicitud a la API de Localess para obtener una versión localizada del mensaje "¡Hola Mundo!". La respuesta se muestra en la aplicación, lo que ilustra cómo se puede recuperar y renderizar contenido dinámico basado en la configuración regional.\n\nEsta sencilla aplicación es ideal para desarrolladores que se inician en Localess y buscan un ejemplo rápido y funcional de cómo empezar a trabajar con la plataforma.',
  },
};

/** The title a draft of Home carries in every locale: its published title with this suffix. */
export const DRAFT_SUFFIX = ' (draft)';

function page(locale: string, title: string): Page {
  return {
    _id: 'e2e-home-page',
    _schema: 'Page',
    title,
    description: COPY[locale].description,
    buttons: [
      { _id: 'e2e-home-button-primary', _schema: 'Button', label: 'Primary', type: 'primary' },
      { _id: 'e2e-home-button-secondary', _schema: 'Button', label: 'Secondary', type: 'secondary' },
    ],
    content: richText,
  };
}

/** Home, the page every playground renders: published in all six locales, with a draft that differs in its title. */
export const home: FixtureDocument = {
  id: IDS.home,
  kind: 'document',
  name: 'Home',
  slug: 'home',
  fullSlug: 'home',
  parentSlug: '',
  createdAt: '2025-04-17T07:58:46.492Z',
  updatedAt: '2026-08-31T15:39:32.553Z',
  publishedAt: '2026-08-31T15:39:39.469Z',
  published: Object.fromEntries(Object.entries(COPY).map(([locale, { title }]) => [locale, page(locale, title)])),
  draft: Object.fromEntries(Object.entries(COPY).map(([locale, { title }]) => [locale, page(locale, title + DRAFT_SUFFIX)])),
};

/** The published title of Home per locale, for assertions. */
export const HOME_TITLES: Record<string, string> = Object.fromEntries(Object.entries(COPY).map(([locale, { title }]) => [locale, title]));
