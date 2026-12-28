package com.aurvest;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

@Entity @Table(name="users") class User {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @Column(unique=true) public String mobile;
  public String name, email, passwordHash, language, accountType, termsVersion;
  public Instant termsAcceptedAt;
  public String holder, bankName, branch, ifsc, accountLast4, accountKind;
}
@Entity class Goal {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  public Long userId; public String name, type;
  public long target, saved; public int days; public boolean paused; public Boolean autopay;
}
@Entity class Txn {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  public Long userId; public Instant at = Instant.now(); public String text;
}
interface Users extends JpaRepository<User,Long> { Optional<User> findByMobile(String mobile); }
interface Goals extends JpaRepository<Goal,Long> { List<Goal> findByUserId(Long id); }
interface Txns extends JpaRepository<Txn,Long> { List<Txn> findByUserIdOrderByIdDesc(Long id); }
