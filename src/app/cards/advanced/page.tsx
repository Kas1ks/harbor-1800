"use client";

import { DeckEditor } from "@/components/cards/DeckEditor";

export default function AdvancedCardsPage() {
  return (
    <DeckEditor
      deck="advanced"
      title="Колода красных, фиолетовых и бирюзовых"
      intro="Карты ремесленников, инженеров и инвесторов. Очки у каждой карты 8. Правьте строки и сохраните. Товары и жители пишите названиями: стальные балки, окна, ремесленник 1. Улучшение всегда касается синих и красных жителей, в деталях укажите только число. Бонус «Ресурс Нового Света» даёт один любой ресурс Нового Света, детали можно оставить пустыми. Бонус «Карты экспедиции» даёт 2 карты экспедиции."
      apiPath="/api/cards/advanced"
      links={[
        { href: "/cards", label: "Колода зелёных и синих" },
        { href: "/cards/new-world", label: "Колода жителей Нового Света" },
        { href: "/tiles", label: "Острова Старого и Нового Света" },
        { href: "/objectives", label: "Колода заданий" },
        { href: "/expeditions", label: "Колода экспедиций" },
      ]}
    />
  );
}
