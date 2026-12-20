import { defineConfig } from '@localess/schema';

import { Article } from './article';
import { Button } from './button';
import { ButtonType } from './button-type';
import { Card } from './card';
import { Page } from './page';
import { Section } from './section';
import { Size } from './size';

export const config = defineConfig({
  schemas: [Article, Button, ButtonType, Card, Page, Section, Size],
});
