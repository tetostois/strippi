import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";

const PaymentCanceled = () => {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-6">
      <SEO
        title="Payment Canceled – Stripe + React"
        description="Your payment was canceled. You can try again anytime."
        canonical={typeof window !== "undefined" ? window.location.href : undefined}
      />
      <section className="text-center glass-panel rounded-2xl p-10 shadow-glow max-w-md">
        <h1 className="text-3xl font-bold mb-3">Payment canceled</h1>
        <p className="text-muted-foreground mb-6">No charge was made. You can restart checkout when ready.</p>
        <Button variant="default" asChild>
          <a href="/">Back to home</a>
        </Button>
      </section>
    </main>
  );
};

export default PaymentCanceled;
