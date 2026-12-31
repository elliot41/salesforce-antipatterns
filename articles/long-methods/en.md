---
title: "Antipattern: methods that are too long"
lang: en
date: 2026-12-31
---

# Antipattern: methods that are too long

One `static` method that does everything, with a comment to announce each step:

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

The example is shortened. In a real codebase, this method can run to 300 lines.

## How it happens

Nobody writes 300 lines in one go. You add an `if` for one request, then another. Each addition is small, and changing the existing method feels less risky than splitting it.

## What it costs

- **When reading**: you have to go through everything to find the rule you are looking for.
- **When changing it**: a variable declared at the top can be modified anywhere below.
- **When testing**: to check how `Rating` is computed, you have to insert leads, run every step, then query the leads again.

## Split it by step

The comments already show where to cut. Each step becomes a `static` method in the same class, and the comment becomes its name:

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

`qualify` now reads like a table of contents. There is no object or new class to create: each method receives what it needs as parameters.

And the `Rating` logic can be tested without any DML. If these methods are in a `LeadService` class:

```apex
@IsTest
static void highRevenueIsHot() {
    Lead record = new Lead(AnnualRevenue = 2000000);

    Assert.areEqual('Hot', LeadService.getRating(record));
}
```

## The trap: hiding a query in a loop

Limits apply to the transaction, not to the method. Splitting therefore does not give you more queries, and it can even hide some. Here, nothing in the loop shows that it runs one SOQL query per lead (the example is meant for *Execute Anonymous*, which does not accept the `static` keyword):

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

With 200 leads, you exceed the limit of 100 queries in a synchronous transaction. The rule: a method called in a loop does no SOQL and no DML. A method that needs them takes the whole list, before the loop:

```apex
Set<String> knownCompanies = getKnownCompanies(leads); // 1 query

for (Lead record : leads) {
    if (knownCompanies.contains(record.Company)) {
        record.Rating = 'Hot';
    }
}
```

## How long is too long?

There is no official threshold. Martin Fowler gets suspicious beyond half a dozen lines. PMD, the code analysis tool, reports an Apex method from 40 statements by default.

The number of lines is only a hint. Two questions are more useful:

- Do you need a comment to separate the steps?
- Is it hard to name the method without writing "and"?

Conversely, there is no need to split a short method that reads in one go. If the new method's name says no more than its code, leave the code where it is.

## Takeaway

One method, one step, one clear name. And keep SOQL and DML out of methods called in a loop.

## Sources

- [Improve Your Apex Code, Trailhead](https://trailhead.salesforce.com/content/learn/modules/success-cloud-coding-conventions/improve-your-apex-code-sc)
- [Function Length, Martin Fowler](https://www.martinfowler.com/bliki/FunctionLength.html)
- [Apex Design Rules, PMD](https://docs.pmd-code.org/latest/pmd_rules_apex_design.html)
