// Settings rows the real selectors do not have (yet): each is the mock's row with its reason and the job that retires it; tests/ui/fixtures/real-rows.test.js fails when a real row for one of them appears.

export const MOCK_ONLY = {
  // A pack-supplied custom view: the live list is whatever the installed packs bring, none in a clean install.
  addons: (R) => [
    R("Custom views", "addons.wantedPosterSample", "btn", "Wanted poster (sample)", null, {"hint":"From Ersveil · shows bounties as posters · needs approval","options":["Approve","Preview"]}),
  ],
};
