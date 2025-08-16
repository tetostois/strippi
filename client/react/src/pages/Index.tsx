import hero from "@/assets/stripe-hero.jpg";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { CreditCard, Repeat } from "lucide-react";
import { useEffect, useState } from "react";

const Index = () => {
  const [prices, setPrices] = useState<Record<string, { name: string; priceCents: number }>>({});
  const apiBase = import.meta.env.VITE_API_URL;

  useEffect(() => {
    const run = async () => {
      try {
        const res = await fetch(`${apiBase}/products`);
        if (!res.ok) throw new Error("Impossible de charger les produits");
        const list: Array<{ id: string; name: string; priceCents: number }> = await res.json();
        const map: Record<string, { name: string; priceCents: number }> = {};
        for (const p of list) map[p.id] = { name: p.name, priceCents: p.priceCents };
        setPrices(map);
      } catch (e) {
        console.error(e);
      }
    };
    run();
  }, [apiBase]);

  const euro = (cents?: number) => (typeof cents === "number" ? (cents / 100).toFixed(2) : "—");

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8">
      {/* Article : Téléphone */}
      <div className="glass-panel rounded-xl p-6 text-center shadow-md">
        <img
          src="https://img.freepik.com/free-photo/modern-smartphone-balancing-with-hand-3d-rendering_47987-15859.jpg"
          alt={prices["telephone"]?.name || "Téléphone"}
          className="w-full h-48 object-cover rounded-md mb-4"
        />
        <h2 className="text-xl font-semibold mb-2">{prices["telephone"]?.name || "Téléphone"}</h2>
        <p className="text-lg text-muted-foreground mb-4">Prix : {euro(prices["telephone"]?.priceCents)} €</p>
        <Button variant="default" size="lg" asChild>
          <a href="/payment-methods?productId=telephone&qty=1" aria-label="Acheter Téléphone">
            Payer maintenant
          </a>
        </Button>
      </div>

      {/* Article : Ordinateur */}
      <div className="glass-panel rounded-xl p-6 text-center shadow-md">
        <img
          src="https://img.freepik.com/free-photo/laptop-balancing-with-hand-3d-rendering_47987-15860.jpg"
          alt={prices["ordinateur"]?.name || "Ordinateur"}
          className="w-full h-48 object-cover rounded-md mb-4"
        />
        <h2 className="text-xl font-semibold mb-2">{prices["ordinateur"]?.name || "Ordinateur"}</h2>
        <p className="text-lg text-muted-foreground mb-4">Prix : {euro(prices["ordinateur"]?.priceCents)} €</p>
        <Button variant="default" size="lg" asChild>
          <a href="/payment-methods?productId=ordinateur&qty=1" aria-label="Acheter Ordinateur">
            Payer maintenant
          </a>
        </Button>
      </div>
    </div>
  );
};

export default Index;
