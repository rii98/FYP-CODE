import AuthScene from './AuthScene';

const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1400&q=80';

export default function AuthCardLayout({
  title,
  subtitle,
  children,
  footer,
  backTo = '/',
  backLabel = 'Back to Home'
}) {
  return (
    <AuthScene
      title={title}
      subtitle={subtitle}
      heroImage={DEFAULT_HERO_IMAGE}
      heroEyebrow="Account Recovery"
      heroTitle="Get back into your travel account smoothly"
      heroCopy="Reset credentials, protect your profile, and return to booking without the usual friction."
      heroQuote="A strong recovery flow builds trust before the next trip even starts."
      heroAuthor="TravelPort Support"
      heroRole="Security and traveler success"
      heroStats={[
        { label: 'Recovery', value: 'Fast' },
        { label: 'Security', value: 'Protected' },
        { label: 'Access', value: 'Guided' }
      ]}
      backTo={backTo}
      backLabel={backLabel}
      footer={footer}
    >
      {children}
    </AuthScene>
  );
}
