import { useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

export const PaymentForm = () => {
  const stripe = useStripe();
  const elements = useElements();
  const [isLoading, setIsLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setPaymentError(null);

    if (!stripe || !elements) {
      setPaymentError("Stripe n'est pas initialisé correctement");
      setIsLoading(false);
      return;
    }

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: window.location.origin + '/payment-success',
        },
      });

      if (error) {
        if (error.type === 'card_error') {
          setPaymentError(`Erreur de carte: ${error.message}`);
        } else if (error.type === 'validation_error') {
          setPaymentError(`Erreur de validation: ${error.message}`);
        } else {
          setPaymentError(error.message || 'Erreur lors du paiement');
        }
        setIsLoading(false);
        return;
      }
    } catch (err: any) {
      setPaymentError(err.message || 'Erreur technique lors du paiement');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informations de paiement</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <div className="mt-4">
            <PaymentElement />
          </div>

          {paymentError && (
            <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg">
              {paymentError}
            </div>
          )}

          <Button
            type="submit"
            className="w-full mt-4"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                En cours de traitement...
              </>
            ) : (
              'Payer maintenant'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
