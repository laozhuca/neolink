# Completing NeoLink changes

Unless the user asks for review only or specifies a different stopping point, carry each change through testing, review, a ready-for-review pull request, and merge. Handle the merge when repository requirements are satisfied. If a required review, failing check, or permission blocks progress, identify the specific blocker.

For changes to the public site, publish the contents of the merged `dist/` directory at the root of `gh-pages`. Wait for the GitHub Pages deployment for that commit to succeed. Verify that the public entry point loads the updated assets and that the requested behavior works there before reporting the change as live. Include the public URL in the completion message.

The public site is https://laozhuca.github.io/neolink/.
