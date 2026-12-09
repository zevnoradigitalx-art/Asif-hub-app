import { SeoHead } from '../components/SeoHead';

export function TermsPage() {
  return (
    <>
      <SeoHead
        title="Terms and Conditions | Asif AppHub"
        description="Terms and Conditions governing use of the Asif AppHub website and Android APK packages."
        path="/terms"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
            Terms and Conditions
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Terms of use for Asif AppHub
          </p>
        </div>
      </section>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-sm sm:text-base text-slate-700 leading-relaxed">
        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing or using Asif AppHub, you agree to comply with these Terms and Conditions. If you do not agree with any part of these terms, please discontinue use of the site.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            2. Android APK Distribution
          </h2>
          <p>
            Applications published on Asif AppHub are provided for personal Android device use. Always verify the package identifier and release version displayed on the application&apos;s detail page prior to installation.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            3. Availability &amp; Updates
          </h2>
          <p>
            Direct APK links are enabled only when an exact release asset URL has been verified. Release availability, version specifications, and compatibility details may be updated at any time without prior notice.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            4. Limitation of Liability
          </h2>
          <p>
            Applications and documentation on Asif AppHub are provided on an &ldquo;as is&rdquo; basis without warranties of any kind, express or implied, to the maximum extent permitted by applicable law.
          </p>
        </section>
      </article>
    </>
  );
}
