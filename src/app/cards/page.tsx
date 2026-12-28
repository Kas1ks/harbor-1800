"use client";

import { DeckEditor } from "@/components/cards/DeckEditor";

export default function CardsPage() {
  return (
    <DeckEditor
      deck="basic"
      title="Колода зелёных и синих"
      intro="46 карт фермеров и рабочих. Правьте строки и сохраните. Товары и жители пишите названиями: древесина, кирпичи, рабочий 1. Улучшение всегда касается зелёных и синих жителей, в деталях укажите только число."
      apiPath="/api/cards/basic"
      links={[
        { href: "/cards/advanced", label: "Колода красных, фиолетовых и бирюзовых" },
        { href: "/cards/new-world", label: "Колода жителей Нового Света" },
        { href: "/tiles", label: "Острова Старого и Нового Света" },
        { href: "/objectives", label: "Колода заданий" },
        { href: "/expeditions", label: "Колода экспедиций" },
      ]}
    />
  );
}
