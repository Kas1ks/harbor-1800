import Link from "next/link";
import { IndustryTile } from "@/components/table/IndustryTile";
import { GOODS, INDUSTRIES, PRINTED } from "@/game/data";
import { ExtraActionIcon, GoodIcons, HandCardIcon, IconLegend, TierIcon, TokenIcons } from "@/game/icons";
import { TIER_LABEL } from "@/game/types";

export default function IconsPage() {
  return (
    <main className="wrap">
      <section className="panel">
        <Link className="icons-home" href="/">На главную</Link>
        <h1>Иконки</h1>
        <p>Товары, жители, жетоны, золото, дополнительное действие и сброс карты.</p>
        <IconLegend goods={GOODS} />
        <h2>Пример стоимости</h2>
        <div className="icons">
          <GoodIcons goods={["timber", "bricks", "sails"]} />
          <TierIcon tier="worker" />
          <TokenIcons kind="trade" count={1} />
          <TokenIcons kind="explore" count={1} />
          <TokenIcons kind="expedition" count={1} />
          <TokenIcons kind="gold" count={1} />
          <ExtraActionIcon />
          <HandCardIcon />
        </div>
        <div className="tile-catalog">
          <h2>Плашки производств</h2>
          <p>Слева сторона постройки для рынка, справа сторона производства для острова. Цвет рамки показывает, кто работает на плашке.</p>
          <h3>Стартовые на острове</h3>
          <div className="tile-catalog-grid">
            {PRINTED.map((industry) => (
              <figure className="tile-pair" key={industry.id}>
                <IndustryTile industry={industry} side="production" />
                <figcaption>{industry.name}: {TIER_LABEL[industry.worker]}</figcaption>
              </figure>
            ))}
          </div>
          <h3>Рынок</h3>
          <div className="tile-catalog-grid">
            {INDUSTRIES.map((industry) => (
              <figure className="tile-pair" key={industry.id}>
                <IndustryTile industry={industry} side="blueprint" remaining={industry.copies} />
                <IndustryTile industry={industry} side="production" />
                <figcaption>{industry.name}: {TIER_LABEL[industry.worker]}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
