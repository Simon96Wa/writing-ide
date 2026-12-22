# Gemini model selection uses a server-discovered writing catalog

The client requests a Gemini model catalog from the chat server when an API key is available and caches the last successful catalog per credential context without storing the key itself. The server lists Gemini models, admits only text-generation Flash or Pro models that are not specialist or preview variants, and chooses the newest stable Flash model as the standard option.

The active model remains Gemini-only and is validated against the credential-scoped server catalog before chat requests. If discovery shows the saved model is unavailable, the client persistently selects the current standard model; discovery failures may show its matching cached catalog. This favors predictable writing-oriented choices over exposing every provider model or supporting multiple providers.
