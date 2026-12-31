---
title: "Antipattern : les méthodes trop longues"
lang: fr
date: 2026-12-31
---

# Antipattern : les méthodes trop longues

Une méthode `static` qui fait tout, avec un commentaire pour annoncer chaque étape :

```apex
public static void qualify(List<Lead> leads) {
    for (Lead record : leads) {
        // Set the default country
        if (record.Country == null) {
            record.Country = 'France';
        }

        // Compute the rating
        if (record.AnnualRevenue > 1000000) {
            record.Rating = 'Hot';
        } else if (record.NumberOfEmployees > 200) {
            record.Rating = 'Warm';
        } else {
            record.Rating = 'Cold';
        }

        // ... and ten more steps
    }

    update leads;
}
```

L'exemple est raccourci. Dans une vraie base de code, cette méthode peut faire 300 lignes.

## Pourquoi on en arrive là

Personne n'écrit 300 lignes d'un coup. On ajoute un `if` pour une demande, puis un autre. Chaque ajout est petit, et modifier la méthode existante semble moins risqué que la découper.

## Ce que ça coûte

- **À la lecture** : il faut tout parcourir pour trouver la règle qu'on cherche.
- **À la modification** : une variable déclarée en haut peut être modifiée n'importe où plus bas.
- **Aux tests** : pour vérifier le calcul du `Rating`, il faut insérer des leads, exécuter toutes les étapes, puis relire les leads en base.

## Découper par étape

Les commentaires indiquent déjà où couper. Chaque étape devient une méthode `static` dans la même classe, et le commentaire devient son nom :

```apex
public static void qualify(List<Lead> leads) {
    for (Lead record : leads) {
        setDefaultCountry(record);
        record.Rating = getRating(record);
    }

    update leads;
}

private static void setDefaultCountry(Lead record) {
    if (record.Country == null) {
        record.Country = 'France';
    }
}

@TestVisible
private static String getRating(Lead record) {
    if (record.AnnualRevenue > 1000000) {
        return 'Hot';
    }
    if (record.NumberOfEmployees > 200) {
        return 'Warm';
    }
    return 'Cold';
}
```

`qualify` se lit maintenant comme un sommaire. Pas besoin de créer un objet ni une nouvelle classe : chaque méthode reçoit en paramètre ce dont elle a besoin.

Et le calcul du `Rating` se teste sans aucun DML. Si ces méthodes sont dans une classe `LeadService` :

```apex
@IsTest
static void highRevenueIsHot() {
    Lead record = new Lead(AnnualRevenue = 2000000);

    Assert.areEqual('Hot', LeadService.getRating(record));
}
```

## Le piège : cacher une requête dans une boucle

Les limites s'appliquent à la transaction, pas à la méthode. Découper ne donne donc pas droit à plus de requêtes, et peut même en masquer. Ici, rien dans la boucle ne montre qu'elle lance une requête SOQL par lead (l'exemple est à lancer dans *Execute Anonymous*, qui n'accepte pas le mot-clé `static`) :

```apex
Boolean isKnownCompany(Lead record) {
    List<Account> matches = [SELECT Id FROM Account WHERE Name = :record.Company];
    return !matches.isEmpty();
}

List<Lead> leads = new List<Lead>{
    new Lead(Company = 'Acme'),
    new Lead(Company = 'Globex'),
    new Lead(Company = 'Initech')
};

for (Lead record : leads) {
    if (isKnownCompany(record)) {
        record.Rating = 'Hot';
    }
}

System.debug(Limits.getQueries()); // 3
```
{: .run}

Avec 200 leads, on dépasse la limite de 100 requêtes d'une transaction synchrone. La règle : une méthode appelée dans une boucle ne fait ni SOQL ni DML. Celle qui en a besoin reçoit toute la liste, avant la boucle :

```apex
Set<String> knownCompanies = getKnownCompanies(leads); // 1 query

for (Lead record : leads) {
    if (knownCompanies.contains(record.Company)) {
        record.Rating = 'Hot';
    }
}
```

## À partir de quand est-ce trop long ?

Il n'y a pas de seuil officiel. Martin Fowler se méfie au-delà d'une demi-douzaine de lignes. PMD, l'outil d'analyse de code, signale par défaut une méthode Apex à partir de 40 instructions.

Le nombre de lignes n'est qu'un indice. Deux questions sont plus utiles :

- Faut-il un commentaire pour séparer les étapes ?
- Est-il difficile de nommer la méthode sans écrire « et » ?

À l'inverse, inutile de découper une méthode courte qui se lit d'une traite. Si le nom de la nouvelle méthode n'en dit pas plus que son code, laissez le code en place.

## À retenir

Une méthode, une étape, un nom clair. Et gardez le SOQL et le DML hors des méthodes appelées dans une boucle.

## Sources

- [Improve Your Apex Code, Trailhead](https://trailhead.salesforce.com/content/learn/modules/success-cloud-coding-conventions/improve-your-apex-code-sc)
- [Function Length, Martin Fowler](https://www.martinfowler.com/bliki/FunctionLength.html)
- [Apex Design Rules, PMD](https://docs.pmd-code.org/latest/pmd_rules_apex_design.html)
