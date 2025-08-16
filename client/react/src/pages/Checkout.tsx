import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { CreditCard, Banknote } from "lucide-react";
import { usePaymentData } from "@/hooks/usePaymentData";
import { PaymentForm } from "@/components/payment/PaymentForm";
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';

const Checkout = () => {
  const { paymentData, updateAmount, updateCurrency, updateProduct } = usePaymentData();
  const [searchParams] = useSearchParams();
  const productId = searchParams.get('productId') || undefined;
  const qtyParam = searchParams.get('qty');
  const quantity = qtyParam ? parseInt(qtyParam, 10) || undefined : undefined;
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loadingPI, setLoadingPI] = useState<boolean>(false);
  const [piError, setPiError] = useState<string | null>(null);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const euros = parseFloat(e.target.value);
    if (!isNaN(euros)) {
      // Stocker en centimes pour cohérence avec l'API serveur/Stripe
      updateAmount(Math.round(euros * 100));
    }
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateCurrency(e.target.value);
  };

  const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '');

  // UI mirror of known product catalog for display purposes only
  const productCatalog: Record<string, { name: string; price: number }> = {
    basic: { name: 'Produit Basic', price: 1499 },
    pro: { name: 'Produit Pro', price: 4900 },
    enterprise: { name: 'Produit Enterprise', price: 12900 },
    chaussure: { name: 'Chaussure', price: 7999 },
    telephone: { name: 'Téléphone', price: 14999 },
    ordinateur: { name: 'Ordinateur', price: 59999 },
  };

  // When productId/quantity changes, reflect product name and price in the UI summary
  useEffect(() => {
    if (productId && productCatalog[productId]) {
      const { name, price } = productCatalog[productId];
      updateProduct(name);
      // Appliquer la quantité (par défaut 1) et stocker en centimes
      const qty = quantity && quantity > 0 ? quantity : 1;
      updateAmount(price * qty);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, quantity]);

  useEffect(() => {
    const createPaymentIntent = async () => {
      setLoadingPI(true);
      setPiError(null);
      setClientSecret(null);
      try {
        const body = productId
          ? { productId, quantity: quantity || 1, currency: paymentData.currency.toUpperCase() }
          : { amount: paymentData.amount, currency: paymentData.currency.toUpperCase() };
        const res = await fetch(`${import.meta.env.VITE_API_URL}/create-payment-intent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error?.message || 'Erreur serveur');
        }
        const data = await res.json();
        setClientSecret(data.clientSecret);
      } catch (err: any) {
        setPiError(err.message || 'Erreur lors de la création du paiement');
      } finally {
        setLoadingPI(false);
      }
    };
    createPaymentIntent();
  }, [paymentData.amount, paymentData.currency, productId, quantity]);

  return (
    <main className="min-h-screen bg-background py-10 md:py-16">
      <SEO
        title="Checkout – Stripe"
        description="Vue client de paiement: carte bancaire et virement, avec récapitulatif."
        canonical={typeof window !== "undefined" ? window.location.href : undefined}
      />
      <section className="container grid gap-8 md:grid-cols-5">
        
      <div className="md:col-span-2 md:col-start-2 space-y-6">
          <Card className="shadow-glow">
            <CardHeader>
              <CardTitle>Récapitulatif</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Produit</span>
                <span>{paymentData.product}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Prix</span>
                <span>{(paymentData.amount / 100).toFixed(2)} €</span>
              </div>
              {productId && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Quantité</span>
                  <span>{quantity || 1}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">TVA</span>
                <span>{(paymentData.tax / 100).toFixed(2)} €</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between font-semibold">
                <span>Total</span>
                <span>{(paymentData.total / 100).toFixed(2)} €</span>
              </div>
              <div className="space-y-2 pt-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="amount">Montant (€)</Label>
                  <Input
                    id="amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={(paymentData.amount / 100).toFixed(2)}
                    onChange={handleAmountChange}
                    readOnly={!!productId}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="currency">Devise</Label>
                  <select
                    id="currency"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={paymentData.currency}
                    onChange={handleCurrencyChange}
                  >
                    <option value="eur">EUR (€)</option>
                    <option value="usd">USD ($)</option>
                  </select>
                </div>
              </div>
              {piError && (
                <div className="mt-2 p-3 bg-red-50 text-red-700 rounded">{piError}</div>
              )}
              <div className="pt-4 grid gap-3">
                {clientSecret && (
                  <Elements
                    stripe={stripePromise}
                    options={{
                      clientSecret,
                      locale: 'fr',
                      appearance: { theme: 'stripe' },
                    }}
                  >
                    <PaymentForm />
                  </Elements>
                )}
              </div>
              
              
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
};

export default Checkout;
