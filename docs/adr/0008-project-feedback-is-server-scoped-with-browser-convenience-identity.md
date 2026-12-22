# Project feedback is server-scoped and uses browser-local convenience identity

The feedback board reads and writes `.ai-writing-ide-feedback.json` through the TypeScript server's feedback endpoint, so the board is shared by clients of that server and is independent of the currently opened workspace. Entries record an author browser ID and voter browser IDs; the browser-local ID controls edit/delete visibility and one-upvote behavior.

This makes feedback available even in the sample workspace and avoids requiring browser filesystem permissions for the board. Browser IDs are a convenience mechanism, not authentication or authorization, so this design is appropriate only for the current trusted/local product scope.
