package com.roadregistry;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Scanner;

public class Person {
    private String personID, firstName, lastName, address, birthdate;
    private boolean isSuspended;
    private String lastError;

  
    public Person(String personID,
                  String firstName,
                  String lastName,
                  String address,
                  String birthdate) {
        this.personID    = personID;
        this.firstName   = firstName;
        this.lastName    = lastName;
        this.address     = address;
        this.birthdate   = birthdate;
        this.isSuspended = false;
        this.lastError   = null;
    }

    

   
    public String getLastError() {
        return lastError;
    }

  
    public boolean isSuspended() {
        return isSuspended;
    }

    
    public boolean addPerson() {
        lastError = null;

        if (!validatePersonIDFormat(personID)) {
            lastError = "Invalid PersonID: must be 10 chars, first two digits 2-9, 2 or more specials in positions 3-8, last two A-Z";
            return false;
        }
        if (!validateAddressFormat(address)) {
            lastError = "Invalid address: must be Num|Street|City|Victoria|Country";
            return false;
        }
        if (!validateDateFormat(birthdate)) {
            lastError = "Invalid birthdate: must be DD-MM-YYYY";
            return false;
        }

        Path p = Paths.get("persons.txt");
        try (BufferedWriter w = Files.newBufferedWriter(p,
                StandardCharsets.UTF_8,
                StandardOpenOption.CREATE, 
                StandardOpenOption.APPEND)) {
           
            w.write(String.join("|", personID, firstName, lastName, address, birthdate));
            w.newLine();
        } catch (IOException ioe) {
            lastError = "I/O error writing persons.txt: " + ioe.getMessage();
            return false;
        }

        return true;
    }

    
    public boolean updatePersonalDetails(String newID,
                                         String newFirst,
                                         String newLast,
                                         String newAddr,
                                         String newBday) {
        lastError = null;

       
        int age = calculateAge(this.birthdate);
        if (age >= 0 && age < 18 && !newAddr.equals(this.address)) {
            lastError = "Under 18 cannot change address";
            return false;
        }


        boolean bdChanged    = !newBday.equals(this.birthdate);
        boolean othersChanged= !newID.equals(this.personID)
                             || !newFirst.equals(this.firstName)
                             || !newLast.equals(this.lastName)
                             || !newAddr.equals(this.address);
        if (bdChanged && othersChanged) {
            lastError = "Cannot change other fields when birthdate changes";
            return false;
        }

    
        char c0 = this.personID.charAt(0);
        if (Character.isDigit(c0)
         && (Character.getNumericValue(c0) % 2 == 0)
         && !newID.equals(this.personID)) {
            lastError = "Original ID starts with even digit; cannot change ID";
            return false;
        }

       
        if (!validatePersonIDFormat(newID)) {
            lastError = "New PersonID invalid";
            return false;
        }
        if (!validateAddressFormat(newAddr)) {
            lastError = "New address invalid";
            return false;
        }
        if (!validateDateFormat(newBday)) {
            lastError = "New birthdate invalid";
            return false;
        }

      
        Path p = Paths.get("persons.txt");
        List<String> lines;
        try {
            lines = Files.readAllLines(p, StandardCharsets.UTF_8);
        } catch (IOException ioe) {
            lastError = "Cannot read persons.txt: " + ioe.getMessage();
            return false;
        }

        boolean did = false;
        List<String> out = new ArrayList<>(lines.size());
        for (String L : lines) {
            if (L.startsWith(this.personID + "|")) {
               
                out.add(String.join("|", 
                    newID, newFirst, newLast, newAddr, newBday
                ));
                did = true;
            } else {
                out.add(L);
            }
        }
        if (!did) {
            lastError = "PersonID not found in persons.txt";
            return false;
        }

        try {
            Files.write(p, out, StandardCharsets.UTF_8);
        } catch (IOException ioe) {
            lastError = "Cannot write persons.txt: " + ioe.getMessage();
            return false;
        }

        
        this.personID = newID;
        this.firstName= newFirst;
        this.lastName = newLast;
        this.address  = newAddr;
        this.birthdate= newBday;
        return true;
    }

    
    public String addDemeritPoints(String offenseDateStr, int pointsToAdd) {
        lastError = null;
        isSuspended = false;

        if (!validateDateFormat(offenseDateStr)) {
            lastError = "Invalid offense date: must be DD-MM-YYYY";
            return "Failed";
        }
        if (pointsToAdd < 1 || pointsToAdd > 6) {
            lastError = "Points must be between 1 and 6";
            return "Failed";
        }

        SimpleDateFormat sdf = new SimpleDateFormat("dd-MM-yyyy");
        sdf.setLenient(false);
        Date offDate;
        try {
            offDate = sdf.parse(offenseDateStr);
        } catch (ParseException pe) {
            lastError = "Invalid offense date parsing";
            return "Failed";
        }

        
        Calendar cal = Calendar.getInstance();
        cal.setTime(offDate);
        cal.add(Calendar.YEAR, -2);
        Date cutoff = cal.getTime();

        
        int total = pointsToAdd;
        Path dpath = Paths.get("demerits.txt");
        if (Files.exists(dpath)) {
            try {
                for (String L : Files.readAllLines(dpath, StandardCharsets.UTF_8)) {
                    String[] tok = L.split("\\|");
                    if (tok.length == 3 && tok[0].equals(this.personID)) {
                        Date pd = sdf.parse(tok[1]);
                        int pts = Integer.parseInt(tok[2]);
                        if (!pd.before(cutoff) && !pd.after(offDate)) {
                            total += pts;
                        }
                    }
                }
            } catch (Exception e) {
                lastError = "Error reading demerits.txt: " + e.getMessage();
                return "Failed";
            }
        }

        
        int threshold = calculateAge(birthdate) < 21 ? 6 : 12;
        if (total > threshold) {
            isSuspended = true;
        }

        
        try (BufferedWriter w = Files.newBufferedWriter(dpath,
                StandardCharsets.UTF_8,
                StandardOpenOption.CREATE,
                StandardOpenOption.APPEND)) {
            w.write(String.join("|", personID, offenseDateStr, String.valueOf(pointsToAdd)));
            w.newLine();
        } catch (IOException ioe) {
            lastError = "Error writing demerits.txt: " + ioe.getMessage();
            return "Failed";
        }

        return "Success";
    }


    private boolean validatePersonIDFormat(String id) {
        if (id == null || id.length() != 10) return false;
        if (!Character.isDigit(id.charAt(0)) || !Character.isDigit(id.charAt(1))) return false;
        int d0 = Character.getNumericValue(id.charAt(0)),
            d1 = Character.getNumericValue(id.charAt(1));
        if (d0 < 2 || d0 > 9 || d1 < 2 || d1 > 9) return false;
        String mid = id.substring(2, 8);
        long specials = mid.chars().filter(ch -> !Character.isLetterOrDigit(ch)).count();
        if (specials < 2) return false;
        char c8 = id.charAt(8), c9 = id.charAt(9);
        return (c8 >= 'A' && c8 <= 'Z') && (c9 >= 'A' && c9 <= 'Z');
    }

    private boolean validateAddressFormat(String addr) {
        if (addr == null) return false;
        String[] parts = addr.split("\\|");
        
        return parts.length == 5 && "Victoria".equals(parts[3]);
    }

    private boolean validateDateFormat(String ds) {
        if (ds == null) return false;
        try {
            SimpleDateFormat sdf = new SimpleDateFormat("dd-MM-yyyy");
            sdf.setLenient(false);
            sdf.parse(ds);
            return true;
        } catch (ParseException e) {
            return false;
        }
    }

    private int calculateAge(String ds) {
        try {
            SimpleDateFormat sdf = new SimpleDateFormat("dd-MM-yyyy");
            sdf.setLenient(false);
            Date bd = sdf.parse(ds);
            Calendar c0 = Calendar.getInstance(); c0.setTime(bd);
            Calendar c1 = Calendar.getInstance();
            int yrs = c1.get(Calendar.YEAR) - c0.get(Calendar.YEAR);
            if (c1.get(Calendar.MONTH) < c0.get(Calendar.MONTH)
             || (c1.get(Calendar.MONTH)==c0.get(Calendar.MONTH)
                 && c1.get(Calendar.DAY_OF_MONTH)<c0.get(Calendar.DAY_OF_MONTH))) {
                yrs--;
            }
            return yrs;
        } catch (ParseException e) {
            return -1;
        }
    }

    public static void main(String[] args) throws IOException {
        Scanner scanner = new Scanner(System.in);

        loop:
        while (true) {
            System.out.println("\n=== RoadRegistry ===");
            System.out.println("1) Add User");
            System.out.println("2) Update User");
            System.out.println("3) Add Demerit Points");
            System.out.println("4) Exit");
            System.out.print("Choice [1-4]: ");

            String choice = scanner.nextLine().trim();
            switch (choice) {
              case "1":
                System.out.println("\n-- Add User --");
                System.out.print("ID: ");        String id = scanner.nextLine().trim();
                System.out.print("First: ");     String fn = scanner.nextLine().trim();
                System.out.print("Last: ");      String ln = scanner.nextLine().trim();
                System.out.print("Address: ");   String ad = scanner.nextLine().trim();
                System.out.print("Birthdate: "); String bd = scanner.nextLine().trim();

                Person p = new Person(id, fn, ln, ad, bd);
                if (!p.addPerson()) {
                  System.out.println("Error: " + p.getLastError());
                } else {
                  System.out.println("User added.");
                }
                break;

              case "2":
                System.out.println("\n-- Update User --");
                System.out.print("Enter existing ID: ");
                String uid = scanner.nextLine().trim();

                
                List<String> lines = Files.readAllLines(
                  Paths.get("persons.txt"), StandardCharsets.UTF_8);
                String rec = null;
                for (String L : lines) {
                  if (L.startsWith(uid + "|")) { rec = L; break; }
                }
                if (rec == null) {
                  System.out.println("No user with ID " + uid);
                  break;
                }

                String[] tok = rec.split("\\|");
                if (tok.length != 9) {
                  System.out.println("Corrupt entry: " + rec);
                  break;
                }
                String cfn = tok[1], cln = tok[2],
                       cad = String.join("|",
                               tok[3],tok[4],tok[5],tok[6],tok[7]),
                       cbd = tok[8];

                System.out.println("Which field to change?");
                System.out.println("1) First Name");
                System.out.println("2) Last  Name");
                System.out.println("3) Address");
                System.out.println("4) Birthdate");
                System.out.print("Choice: ");
                String f = scanner.nextLine().trim();

                String nfn=cfn, nln=cln, nad=cad, nbd=cbd;
                switch(f) {
                  case "1":
                    System.out.print("New First Name: ");
                    nfn = scanner.nextLine().trim();
                    break;
                  case "2":
                    System.out.print("New Last Name: ");
                    nln = scanner.nextLine().trim();
                    break;
                  case "3":
                    System.out.print("New Address: ");
                    nad = scanner.nextLine().trim();
                    break;
                  case "4":
                    System.out.print("New Birthdate: ");
                    nbd = scanner.nextLine().trim();
                    break;
                  default:
                    System.out.println("Invalid choice");
                    continue loop;
                }

                Person pu = new Person(uid, cfn, cln, cad, cbd);
                if (!pu.updatePersonalDetails(uid, nfn, nln, nad, nbd)) {
                  System.out.println("Error: " + pu.getLastError());
                } else {
                  System.out.println("User updated.");
                }
                break;

              case "3":
                System.out.println("\n-- Add Demerit Points --");
                System.out.print("Enter ID: ");
                String did = scanner.nextLine().trim();

                List<String> ppl = Files.readAllLines(
                  Paths.get("persons.txt"), StandardCharsets.UTF_8);
                String r = null;
                for (String L : ppl) {
                  if (L.startsWith(did + "|")) { r = L; break; }
                }
                if (r == null) {
                  System.out.println("No user with ID " + did);
                  break;
                }

                String[] t = r.split("\\|");
                if (t.length != 9) {
                  System.out.println("Corrupt entry: " + r);
                  break;
                }
                String df = t[1], dl = t[2],
                       da = String.join("|",
                               t[3],t[4],t[5],t[6],t[7]),
                       db = t[8];

                System.out.print("Offense Date: ");
                String od = scanner.nextLine().trim();
                System.out.print("Points [1-6]: ");
                int pts;
                try {
                  pts = Integer.parseInt(scanner.nextLine().trim());
                } catch (NumberFormatException ne) {
                  System.out.println("Must be a number");
                  break;
                }

                Person pd = new Person(did, df, dl, da, db);
                if (!"Success".equals(pd.addDemeritPoints(od, pts))) {
                  System.out.println("Error: " + pd.getLastError());
                } else {
                  System.out.println("Demerit added; Suspended? " + pd.isSuspended());
                }
                break;

              case "4":
                System.out.println("Goodbye!");
                break loop;

              default:
                System.out.println("Invalid choice, please enter 1-4.");
            }
        }

        scanner.close();

    }
}