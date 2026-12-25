# Opinions

Blog statique de Julien : https://jul1n.github.io/opinions/

## Écrire un article

Ajouter un fichier `content/articles/AAAA-MM-JJ-nom.md`. Il sera publié à l'adresse `/opinions/articles/AAAA-MM-JJ-nom.html` : ne plus renommer le fichier ensuite.

```yaml
---
title: "Titre"
date: 2026-07-10 14:00:00 +0200
description: "Phrase affichée sous le titre, dans la liste, le flux et les partages."
tags: [facultatif]
---
```

`resume` remplace `description` si la phrase ne doit pas apparaître sur la page de l'article. Les deux articles de 2020 et 2021 au format `.html` gardent leur texte d'origine.

Tout fichier de `content/articles` est publié : ne pas y laisser de brouillon.

## Construire

```sh
npm ci
npm run build   # écrit le site dans _site/
npm test        # liens internes, ressources externes, IP et courriels
```

Un envoi sur `main` construit, contrôle et publie le site par GitHub Actions.

## Licence

Le code du site est sous [licence MIT](LICENSE). Les articles sont sous licence [Creative Commons BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr), comme indiqué sur le site.
