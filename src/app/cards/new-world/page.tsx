"use client";

import { DeckEditor } from "@/components/cards/DeckEditor";

export default function NewWorldCardsPage() {
  return (
    <DeckEditor
      deck="newWorld"
      title="Колода жителей Нового Света"
      intro="24 карты жителей Нового Света. Очки у каждой карты 5. Правьте строки и сохраните. Товары и жители пишите названиями: хлопковая ткань, ром, рабочий 1. В улучшении укажите жителей и число: рабочий, ремесленник 2. Бонус «Золото и торговля» пишите так: золото 2, торговля 3. Пока в таблице временные карты, их можно заменить."
      apiPath="/api/cards/new-world"
      links={[
        { href: "/cards", label: "Колода зелёных и синих" },
        { href: "/cards/advanced", label: "Колода красных, фиолетовых и бирюзовых" },
        { href: "/tiles", label: "Острова Старого и Нового Света" },
        { href: "/objectives", label: "Колода заданий" },
        { href: "/expeditions", label: "Колода экспедиций" },
      ]}
    />
  );
}
