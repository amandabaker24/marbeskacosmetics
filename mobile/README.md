# Marbeska mobile

Marbeska is an offline skincare routine planner for iOS and Android. It uses Expo SDK 55, React Native, TypeScript, and Expo Router. The app needs no account, backend, API key, or analytics service.

## Set up and run

Use Node.js 20.19.4 or later and npm. For iOS, install Xcode 26.2 or later, an iOS simulator, and CocoaPods on macOS. For Android, install Android Studio, set `ANDROID_HOME` to your Android SDK directory, and start an emulator or connect a device with USB debugging.

From the repository root:

```sh
cd mobile
npm ci
npm run ios
# Or, for Android:
npm run android
```

These commands compile and install a development build and start Metro. Run `npm start` from this directory to restart Metro later. The first native build downloads platform dependencies. Use a development build to verify reminder behavior under Marbeska’s app identity. [Expo’s local development build guide](https://docs.expo.dev/guides/local-app-development/)

For a simulator preview with the matching Expo Go version, run `npx expo start --go --localhost --ios` or use `--android`. A physical device needs an Expo Go version compatible with SDK 55. [Expo Go version guidance](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/)

## Verify

```sh
npm run typecheck
npm test
TZ=America/New_York npm test
TZ=Pacific/Auckland npm test
npx expo export --platform ios --platform android
```

The tests cover recurrence and calendar boundaries, edit and deletion scopes, copy and reorder behavior, date-specific completion, weekly progress, the starter template, product shelf reuse, and notification permission and rollback behavior. For device verification, start with onboarding, add the starter routine, check off a step, and relaunch. In Settings, turn on a reminder, choose a nearby time, background the app, and confirm delivery. Android may delay delivery according to the device’s alarm and battery settings. [Expo Notifications](https://docs.expo.dev/versions/v55.0.0/sdk/notifications/)

## Planner behavior

- Weeks start Monday. The calendar highlights the device’s local today. Checkoffs stay tied to the calendar date they were recorded for when the device changes time zones.
- Repeat rules can be daily, selected weekdays, or one time. A single-day edit applies only to that date. A future edit keeps earlier occurrences, and an all-days edit changes the series. Existing skipped dates remain skipped when editing a repeating series.
- Reordering applies to the selected day’s morning or evening routine. Copying appends unchecked, one-time copies of the selected day’s routines in the same order.
- The streak counts consecutive planned days with all steps complete. Unscheduled days are skipped, and today stays open until the day ends.
- Reminders are local notifications using the device’s clock. Notification permission is requested when a reminder is turned on. A confirmed data reset clears the planner and pending reminders, removes the sample product, and returns to onboarding.

## Structure and data

```text
app/                Onboarding, calendar, products, progress, and settings
src/components/     Shared styles, controls, and editors
src/domain/         Calendar arithmetic, rules, progress, and starter routines
src/data/           Repository interface, SQLite versioning, and React provider
src/notifications/  Local schedules and permission handling
tests/              TypeScript tests using Node’s test runner
```

SQLite stores routine segments with effective dates and a stable step ID. Day overrides hide or replace a single occurrence, and date-and-period order records store manual sorting. Completion rows are keyed by step ID and date. The other tables store the product shelf and preferences. The SQLite repository serializes changes through the app’s data provider and commits related records together. A future sync implementation can sit behind the repository interface. It would need to define cross-device IDs and conflict handling before exchanging data.

## Skin survey and routine suggestions

Open **Take the skin survey** on the Routine tab or **Skin survey** in Settings. The 13-question survey covers current products, actives, sunscreen use, routine length, texture, and budget. The app saves answers and consent in SQLite after the last question. A retake replaces the saved answers when completed. **Delete survey answers** erases the saved profile and consent. Calendar steps imported earlier are managed in the planner.

The rule engine works offline. It filters before ranking by concern order, dataset evidence, skin-type fit, irritancy, then ingredient ID. Unknown ingredient names, missing safety answers, or possible conflicts can leave the plan with the basic cleanser, moisturizer, and sunscreen steps. Yes, skipped, and private pregnancy answers all use the dataset’s `safe` filter along with the production review gate. The engine leaves out new optional ingredients when someone reports a prescription or a medical concern. The basic SPF and product testing copy follows the referenced patient guidance. [American Academy of Dermatology on sunscreen](https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/choosing-right-sunscreen) · [Trying new products](https://www.aad.org/public/everyday-care/skin-care-secrets/prevent-skin-problems/test-skin-care-products) · [Pregnancy and skin care](https://www.aad.org/public/everyday-care/skin-care-secrets/routine/pregnancy-skin-care)

The release ships with all research entries pending review. `data/review.json` has one record for each ingredient and concern. To approve a recommendation, record the reviewer, ISO date, HTTPS study links, and approved wording in both records. The ingredient’s `approvedConcerns` must include the specific concern. Use cosmetic wording in the ingredient field and a short appearance phrase that fits after “may help improve the look of” in the concern field. Develop and review the exact dataset tag matches in `data/concern_mapping.json` separately. The opt-in development preview labels unreviewed ingredients and prevents importing those steps. Marbeska product suggestions require a reviewed product entry, a verified complete formula whose ingredient IDs are all approved, and a matched target ingredient. No product formulas are verified in the bundle.

The source files and MIT notice are bundled byte-for-byte at commit `4853f735dfa85825b5fba731a3547823632dd89b`. `data/source.json` records their checksums and supplies the notice displayed under **Settings → Open source licenses**. The tests check the source bytes, mapping and review coverage, safety rules, conflicts, and calendar import. [Pinned dataset](https://github.com/bsyilmaz/skincare-ingredients-dataset/tree/4853f735dfa85825b5fba731a3547823632dd89b)

Adding a plan preserves existing routines by default. An explicit replacement starts on the selected date and updates only periods present in the plan. An optional ingredient import requires daily broad-spectrum SPF 30+ and may require removing the ingredient from the plan if the calendar already has optional steps.
