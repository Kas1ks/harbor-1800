import { GOODS } from "@/game/data";
import { GoodIcons, IconLegend, TierIcon, TokenIcons } from "@/game/icons";

export default function IconsPage() {
  return (
    <main className="wrap">
      <section className="panel">
        <h1>Иконки</h1>
        <p>Товары, жители и жетоны на картах и в стоимости построек.</p>
        <IconLegend goods={GOODS} />
        <h2>Пример стоимости</h2>
        <div className="icons">
          <GoodIcons goods={["timber", "bricks", "sails"]} />
          <TierIcon tier="worker" />
          <TokenIcons kind="trade" count={1} />
          <TokenIcons kind="explore" count={1} />
          <TokenIcons kind="expedition" count={1} />
        </div>
      </section>
    </main>
  );
}
