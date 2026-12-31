# Salesforce antipatterns

Petits articles sur des antipatterns classiques du développement Salesforce, en français et en anglais.

Short articles on classic Salesforce development antipatterns, in French and English.

## Articles

- `isEmpty()` avant un DML / before DML : [français](articles/isempty-before-dml/fr.md), [English](articles/isempty-before-dml/en.md)
- Méthodes trop longues / methods that are too long : [français](articles/long-methods/fr.md), [English](articles/long-methods/en.md)

## Ajouter un article / Adding an article

Créer `articles/<slug>/fr.md` et `articles/<slug>/en.md` avec `title`, `lang` et `date` en en-tête. L'accueil du site se met à jour tout seul.

Create `articles/<slug>/fr.md` and `articles/<slug>/en.md` with `title`, `lang` and `date` in the front matter. The site's home page updates itself.

## Code exécutable / Runnable code

Ajouter `{: .run}` sur la ligne qui suit un bloc Apex complet pour afficher un bouton « Exécuter ». Le moteur est [Napex](https://github.com/napex-dev/napex), compilé dans `assets/apex/worker.js` par `tools/apex-engine`.

Add `{: .run}` on the line after a self-contained Apex block to show a Run button. The engine is [Napex](https://github.com/napex-dev/napex), bundled into `assets/apex/worker.js` by `tools/apex-engine`.
