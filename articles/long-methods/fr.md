---
title: "Antipattern : les méthodes trop longues"
lang: fr
date: 2026-12-31
---

# Antipattern : les méthodes trop longues

Une méthode `static` qui fait tout, avec un commentaire pour annoncer chaque étape :

```apex
public static void closeDeal(Id opportunityId) {
    // Load the opportunity
    Opportunity opp = [
        SELECT Id, Name, Amount, AccountId, OwnerId
        FROM Opportunity
        WHERE Id = :opportunityId
    ];

    // Check the amount
    if (opp.Amount == null || opp.Amount <= 0) {
        throw new IllegalArgumentException('The amount is required');
    }

    // Close the opportunity
    opp.StageName = 'Closed Won';
    opp.CloseDate = Date.today();
    update opp;

    // Rate the account
    Account acc = new Account(Id = opp.AccountId);
    if (opp.Amount > 100000) {
        acc.Rating = 'Hot';
    } else if (opp.Amount > 10000) {
        acc.Rating = 'Warm';
    } else {
        acc.Rating = 'Cold';
    }
    update acc;

    // Create the follow-up task
    Task followUp = new Task();
    followUp.Subject = 'Call the customer';
    followUp.WhatId = opp.Id;
    followUp.OwnerId = opp.OwnerId;
    followUp.ActivityDate = Date.today().addDays(7);
    insert followUp;

    // Notify the owner
    Messaging.SingleEmailMessage email = new Messaging.SingleEmailMessage();
    email.setTargetObjectId(opp.OwnerId);
    email.setSaveAsActivity(false);
    email.setSubject('Deal closed: ' + opp.Name);
    email.setPlainTextBody('Congratulations!');
    Messaging.sendEmail(new List<Messaging.SingleEmailMessage>{ email });
}
```

Elle charge, vérifie, enregistre, calcule, crée une tâche et envoie un email. Et ce n'est qu'un exemple : dans une vraie base de code, elle peut faire 300 lignes.

## Pourquoi on en arrive là

Personne n'écrit 300 lignes d'un coup. On ajoute un `if` pour une demande, puis un autre. Chaque ajout est petit, et modifier la méthode existante semble moins risqué que la découper.

## Ce que ça coûte

- **À la lecture** : il faut tout parcourir pour trouver la règle qu'on cherche.
- **À la modification** : une variable déclarée en haut peut être modifiée n'importe où plus bas.
- **Aux tests** : pour vérifier le calcul du `Rating`, il faut créer un compte et une opportunité, exécuter toutes les étapes, puis relire le compte en base.

## Découper par étape

Les commentaires indiquent déjà où couper. Chaque étape devient une méthode `static` dans la même classe, et le commentaire devient son nom :

```apex
public static void closeDeal(Id opportunityId) {
    Opportunity opp = getOpportunity(opportunityId);

    checkAmount(opp);
    closeOpportunity(opp);
    rateAccount(opp);
    createFollowUpTask(opp);
    notifyOwner(opp);
}
```

`closeDeal` se lit maintenant comme un sommaire. Pas besoin de créer un objet ni une nouvelle classe.

Voici l'étape du `Rating`. Les autres suivent le même principe :

```apex
private static void rateAccount(Opportunity opp) {
    update new Account(
        Id = opp.AccountId,
        Rating = getRating(opp.Amount)
    );
}

@TestVisible
private static String getRating(Decimal amount) {
    if (amount > 100000) {
        return 'Hot';
    }
    if (amount > 10000) {
        return 'Warm';
    }
    return 'Cold';
}
```

Le calcul se teste maintenant en une ligne, sans créer aucune donnée. Si ces méthodes sont dans une classe `DealService` :

```apex
@IsTest
static void bigDealIsHot() {
    Assert.areEqual('Hot', DealService.getRating(200000));
}
```

## À partir de quand est-ce trop long ?

Il n'y a pas de seuil officiel. Martin Fowler se méfie au-delà d'une demi-douzaine de lignes. PMD, l'outil d'analyse de code, signale par défaut une méthode Apex à partir de 40 instructions.

Le nombre de lignes n'est qu'un indice. Deux questions sont plus utiles :

- Faut-il un commentaire pour séparer les étapes ?
- Est-il difficile de nommer la méthode sans écrire « et » ?

À l'inverse, inutile de découper une méthode courte qui se lit d'une traite. Si le nom de la nouvelle méthode n'en dit pas plus que son code, laissez le code en place.

## À retenir

Une méthode, une étape, un nom clair.

## Sources

- [Improve Your Apex Code, Trailhead](https://trailhead.salesforce.com/content/learn/modules/success-cloud-coding-conventions/improve-your-apex-code-sc)
- [Function Length, Martin Fowler](https://www.martinfowler.com/bliki/FunctionLength.html)
- [Apex Design Rules, PMD](https://docs.pmd-code.org/latest/pmd_rules_apex_design.html)
