import { SEO } from "@/components/SEO";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSearchParams } from "react-router-dom";
import { useState, useMemo, useEffect } from "react";

const MobilePay = () => {
  const [searchParams] = useSearchParams();
  const provider = searchParams.get("provider");
  const providerLabel = (
    provider === "orange" ? "Orange Money" :
    provider === "mtn" ? "MTN Mobile Money" :
    provider === "wave" ? "Wave" :
    provider === "paydunya" ? "PayDunya" :
    provider === "cinetpay" ? "CinetPay" :
    "Mobile Money"
  );

  // Produit sélectionné (optionnel)
  const productId = searchParams.get("productId") || undefined;
  const qtyParam = searchParams.get("qty");
  const qty = Math.max(1, Number(qtyParam || 1));

  // Produits depuis l'API /products (prix en centimes)
  const [products, setProducts] = useState<Record<string, { name: string; priceCents: number }>>({});
  const apiBase = import.meta.env.VITE_API_URL;

  useEffect(() => {
    const run = async () => {
      try {
        const res = await fetch(`${apiBase}/products`);
        const list: Array<{ id: string; name: string; priceCents: number }> = await res.json();
        const map: Record<string, { name: string; priceCents: number }> = {};
        for (const p of list) map[p.id] = { name: p.name, priceCents: p.priceCents };
        setProducts(map);
      } catch (e) {
        console.error(e);
      }
    };
    run();
  }, [apiBase]);

  const selection = useMemo(() => {
    if (!productId || !products[productId]) return null;
    const { name, priceCents } = products[productId];
    const totalCents = priceCents * qty;
    const totalEuros = (totalCents / 100).toFixed(2);
    return { id: productId, name, qty, totalCents, totalEuros };
  }, [productId, qty, products]);

  // Devise autorisée côté serveur (doit matcher CINETPAY_ALLOWED_CURRENCY)
  const allowedCurrency = (import.meta.env.VITE_CINETPAY_ALLOWED_CURRENCY || "XAF").toUpperCase();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const form = e.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    const phone = String(formData.get("phone") || "");
    const amount = selection ? selection.totalCents / 100 : Number(formData.get("amount") || 0);
    const currencyRaw = String(formData.get("currency") || allowedCurrency);
    const outCurrency = (selection ? allowedCurrency : currencyRaw.toUpperCase());
    const description = selection ? `${selection.name} x${selection.qty}` : `Paiement ${providerLabel}`;
    const orderId = `ORD-${Date.now()}`;
    try {
      // Validation côté client pour limiter les 400 côté serveur
      if (!selection) {
        if (outCurrency !== "USD") {
          const isInteger = Math.abs(amount - Math.round(amount)) < 1e-9;
          if (!isInteger) {
            throw new Error("Pour cette devise, le montant doit être un entier.");
          }
          if (Math.round(amount) % 5 !== 0) {
            throw new Error("Pour cette devise, le montant doit être un multiple de 5.");
          }
        }
      }
      const res = await fetch(`${import.meta.env.VITE_API_URL}/mobile/cinetpay/initiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          amount,
          currency: outCurrency,
          description,
          orderId,
          productId: selection?.id,
          quantity: selection?.qty,
        })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error?.message || "Erreur serveur");
      }
      const data = await res.json();
      const url = data?.redirectUrl;
      if (!url) throw new Error("URL de redirection introuvable");
      window.location.href = url;
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'initialisation CinetPay");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background py-10 md:py-16">
      <SEO
        title={`Paiement Mobile – ${providerLabel}`}
        description={`Payer via ${providerLabel}.`}
        canonical={typeof window !== "undefined" ? window.location.href : undefined}
      />
      <section className="container max-w-xl mx-auto space-y-4">
        {selection && (
          <Card className="shadow-glow">
            <CardHeader>
              <CardTitle>Récapitulatif</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between text-sm">
              <div>
                <p className="font-medium">{selection.name}</p>
                <p className="text-muted-foreground">Quantité: {selection.qty}</p>
              </div>
              <div className="text-right font-semibold">Total: {selection.totalEuros} €</div>
            </CardContent>
          </Card>
        )}
        <Card className="shadow-glow">
          <CardHeader>
            <CardTitle>Paiement Mobile – {providerLabel}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="phone">Numéro de téléphone</Label>
                <Input name="phone" id="phone" type="tel" placeholder="Ex: 0700000000" required />
              </div>
              <div>
                <Label htmlFor="amount">Montant (€)</Label>
                <Input
                  name="amount"
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Ex: 10.00"
                  defaultValue={selection ? selection.totalEuros : undefined}
                  readOnly={!!selection}
                  required
                />
              </div>
              <div>
                <Label htmlFor="currency">Devise</Label>
                {selection ? (
                  <>
                    <Input id="currency" value={allowedCurrency} readOnly className="w-full" />
                    <input type="hidden" name="currency" value={allowedCurrency} />
                  </>
                ) : (
                  <select
                    name="currency"
                    id="currency"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    defaultValue={allowedCurrency}
                  >
                    <option value="XOF">XOF</option>
                    <option value="XAF">XAF</option>
                    <option value="GNF">GNF</option>
                    <option value="USD">USD</option>
                  </select>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Redirection..." : `Payer avec ${providerLabel}`}
              </Button>
              {error && (
                <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>
              )}
            </form>
            <p className="text-xs text-muted-foreground mt-3">
              Cette page est une démo. Branchez ici votre passerelle {providerLabel}.
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
};

export default MobilePay;
