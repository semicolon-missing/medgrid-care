<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Demo click path lives in docs/CLICK_PATH.md and is enforced by e2e/click-path.spec.ts (npm run test:path); update both together so rehearsal matches the test.
- Pages read data only through src/data (medgrid.json validated by schema.ts); teammates drop data there without touching pages.
