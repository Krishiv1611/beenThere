import items from "../../content/published.json";
import type { Published } from "./types.ts";

export const PUBLISHED = items;
export const publishedFor = (questionId: string): Published[] =>
  items.flatMap((p) => p.for.filter((f) => f.question === questionId).map((f) => ({ id: p.id, title: p.title, publisher: p.publisher, presenter: p.presenter, url: p.url, covers: f.covers, not: f.not })));
