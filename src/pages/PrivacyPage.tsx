import { SeoHead } from '../components/SeoHead';

export function PrivacyPage() {
  return (
    <>
      <SeoHead
        title="Privacy Policy | Asif AppHub"
        description="Privacy Policy for Asif AppHub website visitors and Android APK downloads."
        path="/privacy"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#0B192C]">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Applies to Asif AppHub web platform
          </p>
        </div>
      </section>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-sm sm:text-base text-slate-700 leading-relaxed">
        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            1. Website Data Practices
          </h2>
          <p>
            Asif AppHub is designed as a lightweight, privacy-conscious Android application directory. We do not require visitor registration, user accounts, or tracking profiles to browse applications or inspect release details.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            2. Application Downloads &amp; External Links
          </h2>
          <p>
            Individual applications listed on Asif AppHub may link to verified APK release assets or official source/release pages (such as GitHub Releases). When you follow an external release link or download a file hosted on a third-party distribution service, that service&apos;s standard server logs and privacy terms may apply.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            3. Individual Android Application Permissions
          </h2>
          <p>
            Each Android application distributed through Asif AppHub operates independently on your device. Review the package permissions prompted by Android during installation before proceeding.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-display font-bold text-[#0B192C]">
            4. Policy Updates
          </h2>
          <p>
            This Privacy Policy may be updated as new applications, verified download endpoints, or administrative features are added to Asif AppHub.
          </p>
        </section>
      </article>
    </>
  );
}
