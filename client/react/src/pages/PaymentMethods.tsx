import { SEO } from "@/components/SEO";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, Smartphone } from "lucide-react";
import { useMemo } from "react";
import { useSearchParams, Link } from "react-router-dom";

const PaymentMethods = () => {
  const [searchParams] = useSearchParams();
  const productId = searchParams.get("productId") || undefined;
  const qtyParam = searchParams.get("qty");
  const qty = Math.max(1, Number(qtyParam || 1));

  // Mirror of server catalog (prices in cents)
  const productCatalog: Record<string, { name: string; price: number }> = {
    basic: { name: "Produit Basic", price: 1499 },
    pro: { name: "Produit Pro", price: 4900 },
    enterprise: { name: "Produit Enterprise", price: 12900 },
    chaussure: { name: "Chaussure", price: 7999 },
    telephone: { name: "Téléphone", price: 14999 },
    ordinateur: { name: "Ordinateur", price: 59999 },
  };

  const selection = useMemo(() => {
    if (!productId || !productCatalog[productId]) return null;
    const { name, price } = productCatalog[productId];
    const totalCents = price * qty;
    const totalEuros = (totalCents / 100).toFixed(2);
    return { id: productId, name, qty, totalCents, totalEuros };
  }, [productId, qty]);

  const stripeHref = selection
    ? `/checkout?productId=${encodeURIComponent(selection.id)}&qty=${selection.qty}`
    : "/checkout";
  const cinetpayHref = selection
    ? `/mobile-pay?provider=cinetpay&productId=${encodeURIComponent(selection.id)}&qty=${selection.qty}`
    : "/mobile-pay?provider=cinetpay";

  return (
    <main className="min-h-screen bg-background py-10 md:py-16">
      <SEO
        title="Méthodes de paiement"
        description="Choisissez votre mode de paiement: Mobile (CinetPay) ou Stripe (carte bancaire)."
        canonical={typeof window !== "undefined" ? window.location.href : undefined}
      />
      <section className="container max-w-4xl mx-auto grid gap-6 md:grid-cols-2">
        {selection && (
          <Card className="md:col-span-2 shadow-glow">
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
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" /> Paiement Mobile (CinetPay)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Payez via CinetPay. Idéal pour les portefeuilles mobiles.
            </p>
            <Button asChild className="w-full">
              <Link to={cinetpayHref} aria-label="Continuer avec CinetPay">
                {selection ? `Continuer avec CinetPay – ${selection.totalEuros} €` : "Continuer avec CinetPay"}
              </Link>
            </Button>
          </CardContent>
        </Card>
        <Card className="shadow-glow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" /> Paiement par carte (Stripe)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Utilisez votre carte bancaire via Stripe pour un paiement sécurisé.
            </p>
            <div className="grid gap-2">
              <Button asChild className="w-full">
                <Link to={stripeHref} aria-label="Payer via Stripe">
                  {selection ? `Payer ${selection.name} – ${selection.totalEuros} €` : "Ouvrir le Checkout"}
                </Link>
              </Button>
              {!selection && (
                <Button variant="secondary" asChild className="w-full">
                  <Link to="/checkout?productId=chaussure&qty=1" aria-label="Payer la Chaussure via Stripe">
                    Acheter "Chaussure" – 79,99 €
                  </Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
};

export default PaymentMethods;
