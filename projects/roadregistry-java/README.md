# RoadRegistry — Driver & Demerit Management System

Java 17 & Maven application with JUnit 5 test suites and GitHub Actions CI enforcing driver registration validation, immutability constraints, and rolling 2-year demerit point suspension thresholds (`ISYS3413` team project, 25% contribution).

## Key Engineering Details
- **Domain Rules (`Code/src/main/java/com/roadregistry/Person.java`):** Strict driver ID, Victorian address, and birthdate validation, age-gated updates, and 2-year rolling demerit suspension logic (`<21`: >6 pts; `>=21`: >12 pts) persisted to file records.
- **Automated Testing & CI (`Code/pom.xml`, `.github/workflows/github-actions-demo.yml`):** JUnit 5 test suites (`PersonTest.java`, `DemeritPointsTest.java`) verified via `mvn --batch-mode verify`.
