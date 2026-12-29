import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const teaching = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/teaching' }),
  schema: z.object({
    title: z.string(),
    role: z.string(),
    venue: z.string(),
    terms: z.string(),
    order: z.number(),
  }),
});

// Add a project by adding a Markdown file to src/content/projects.
const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    url: z.string(),
    order: z.number(),
  }),
});

const students = defineCollection({
  loader: file('./src/data/students.json', {
    parser: (text) =>
      JSON.parse(text).map((s: { name: string }, order: number) => ({ id: s.name, order, ...s })),
  }),
  schema: z.object({
    name: z.string(),
    order: z.number(),
    terms: z.string(),
    school: z.string(),
    image: z.string().optional(),
  }),
});

export const collections = { teaching, projects, students };
