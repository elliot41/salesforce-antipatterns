---
title: "Antipattern : tester isEmpty() avant un DML"
lang: fr
date: 2026-12-31
---

# Antipattern : tester `isEmpty()` avant un DML

On croise ce test dans presque toutes les bases de code Apex :

```apex
insert new Contact(LastName = 'Doe', Email = 'doe@example.com');

List<Contact> contacts = [SELECT Id, Email FROM Contact];
List<Contact> contactsToUpdate = new List<Contact>();

for (Contact con : contacts) {
    if (con.Email == null) {
        con.HasOptedOutOfEmail = true;
        contactsToUpdate.add(con);
    }
}

if (!contactsToUpdate.isEmpty()) {
    update contactsToUpdate;
}
```
{: .run}

Le `if` est inutile. On peut écrire directement :

```apex
update contactsToUpdate;
```

Le contact a déjà un email, donc la liste reste vide. Lancez l'exemple, puis retirez le `if` et relancez : le log affiche toujours une seule instruction DML, celle de l'`insert`.

## Pourquoi on l'écrit

Une transaction synchrone ou asynchrone a droit à 150 instructions DML. On veut donc éviter d'en gaspiller une quand il n'y a rien à enregistrer.

Mais Apex s'en charge : un DML sur une liste vide ne lève pas d'exception et ne consomme pas d'instruction DML.

## Le vérifier soi-même

À lancer dans *Execute Anonymous* :

```apex
List<Account> accounts = new List<Account>();

insert accounts;
update accounts;
delete accounts;

System.debug(Limits.getDmlStatements()); // 0
```
{: .run}

## Ce que coûte le test

À l'exécution, presque rien. Le coût est dans la lecture et les tests :

- trois lignes au lieu d'une, répétées à chaque DML ;
- une branche de plus à comprendre, qui laisse croire que le cas vide est dangereux.

## Le test ne protège pas d'une liste `null`

Une liste vide et une liste `null` sont deux choses différentes. Un DML sur une liste `null` lève une `NullPointerException`, mais `isEmpty()` aussi :

```apex
List<Account> accounts; // null

if (!accounts.isEmpty()) { // NullPointerException
    update accounts;
}
```
{: .run}

La bonne protection est d'initialiser la liste dès sa déclaration.

## Quand garder un `isEmpty()`

**Quand il évite autre chose que le DML.** Une requête SOQL compte dans les limites même si elle ne renvoie rien. Ici, sortir tôt a un vrai intérêt :

```apex
if (accountIds.isEmpty()) {
    return;
}

List<Contact> contacts = [
    SELECT Id, Email
    FROM Contact
    WHERE AccountId IN :accountIds
];
```

**Dans un Flow.** Les règles ne sont pas les mêmes. D'après les essais de Salesforce Time (2021), un *Create Records* sur une collection vide consomme une instruction DML, et un *Delete Records* sans enregistrement échoue. Un élément *Decision* y garde donc son utilité.

## À retenir

Initialisez vos listes, faites votre DML hors des boucles, et laissez Apex gérer le cas vide.

## Sources

- [How to check if list is empty in Apex, Beyond the Cloud](https://blog.beyondthecloud.dev/blog/how-to-check-if-list-is-empty-in-apex)
- [DML Operations for an Empty List in Flow, Salesforce Time](https://salesforcetime.com/2021/10/05/dml-operations-for-an-empty-list-in-flow/)
