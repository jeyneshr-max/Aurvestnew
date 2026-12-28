package com.aurvest;

import jakarta.servlet.http.*;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@SpringBootApplication
public class App {
  public static void main(String[] args) { SpringApplication.run(App.class, args); }

  @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
    return http
      .csrf(c -> c.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                  .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
      .authorizeHttpRequests(a -> a
        .requestMatchers("/", "/index.html", "/*.js", "/*.css", "/error", "/api/csrf", "/api/otp", "/api/register", "/api/login").permitAll()
        .anyRequest().authenticated())
      .build();
  }
}

record Register(String name, String mobile, String email, String password, String language, String accountType, String otp, boolean accepted) {}
record Login(String mobile, String otp) {}
record GoalForm(String name, String type, long target) {}
record Account(String source, String holder, String number, String ifsc, String bankName, String branch, String kind) {}
record Amount(long amount) {}
record Withdraw(long amount, String reason, boolean accepted) {}

@RestController @RequestMapping("/api")
class Api {
  private final Users users; private final Goals goals; private final Txns txns;
  private final Map<String,Otp> otps = new ConcurrentHashMap<>();
  private final SecureRandom random = new SecureRandom();
  private static class Otp { String code; Instant expires; int tries; }

  Api(Users u, Goals g, Txns t) { users = u; goals = g; txns = t; }

  private static void check(boolean ok, String message) {
    if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }

  @GetMapping("/csrf") Map<String,String> csrf(CsrfToken t) { return Map.of("header", t.getHeaderName(), "token", t.getToken()); }

  // Demo: the OTP is printed in the server console. Replace with an SMS provider.
  @PostMapping("/otp") synchronized void otp(@RequestBody Login r) {
    check(r.mobile() != null && r.mobile().matches("[6-9]\\d{9}"), "Invalid mobile number");
    Otp old = otps.get(r.mobile());
    check(old == null || Instant.now().isAfter(old.expires.minusSeconds(30)), "Wait 30 seconds before resending");
    Otp o = new Otp();
    o.code = String.format("%06d", random.nextInt(1_000_000));
    o.expires = Instant.now().plusSeconds(60);
    otps.put(r.mobile(), o);
    System.out.println("OTP for " + r.mobile() + ": " + o.code);
  }

  private synchronized void verify(String mobile, String code) {
    Otp o = mobile == null ? null : otps.get(mobile);
    check(o != null && Instant.now().isBefore(o.expires) && ++o.tries <= 5 && o.code.equals(code), "Wrong or expired OTP");
    otps.remove(mobile);
  }

  private void signIn(User u, HttpServletRequest req, HttpServletResponse res) {
    req.getSession(); req.changeSessionId();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(new UsernamePasswordAuthenticationToken(u.id.toString(), null, List.of()));
    new HttpSessionSecurityContextRepository().saveContext(context, req, res);
  }

  @PostMapping("/register") void register(@RequestBody Register r, HttpServletRequest req, HttpServletResponse res) {
    check(r.name() != null && !r.name().isBlank(), "Name required");
    check(r.email() != null && r.email().matches("\\S+@\\S+\\.\\S+"), "Invalid email");
    check(r.password() != null && r.password().matches("(?=.*[A-Za-z])(?=.*\\d).{8,64}"), "Weak password");
    check(r.accepted(), "Accept the terms");
    verify(r.mobile(), r.otp());
    check(users.findByMobile(r.mobile()).isEmpty(), "Already registered");
    User u = new User();
    u.name = r.name(); u.mobile = r.mobile(); u.email = r.email();
    u.passwordHash = new BCryptPasswordEncoder().encode(r.password());
    u.language = r.language(); u.accountType = r.accountType();
    u.termsVersion = "0.1-en"; u.termsAcceptedAt = Instant.now();
    signIn(users.save(u), req, res);
  }

  @PostMapping("/login") void login(@RequestBody Login r, HttpServletRequest req, HttpServletResponse res) {
    verify(r.mobile(), r.otp());
    signIn(users.findByMobile(r.mobile()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Register first")), req, res);
  }

  private static Long me(java.security.Principal p) { return Long.valueOf(p.getName()); }

  private Goal own(Long id, java.security.Principal p) {
    return goals.findById(id).filter(g -> g.userId.equals(me(p)))
      .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
  }

  private void log(Long userId, String text) { Txn t = new Txn(); t.userId = userId; t.text = text; txns.save(t); }

  @GetMapping("/me") Map<String,Object> dashboard(java.security.Principal p) {
    User u = users.findById(me(p)).orElseThrow();
    Map<String,Object> m = new HashMap<>();
    m.put("name", u.name); m.put("goals", goals.findByUserId(u.id)); m.put("history", txns.findByUserIdOrderByIdDesc(u.id));
    m.put("account", u.accountLast4 == null ? null : u.accountType + ": " + u.bankName + ", " + u.branch + ", " + u.accountKind + ", ****" + u.accountLast4 + ", " + u.ifsc);
    return m;
  }

  // Only the last 4 digits of the account number are stored.
  @PostMapping("/account") void account(@RequestBody Account a, java.security.Principal p) {
    for (String x : new String[]{a.source(), a.holder(), a.bankName(), a.branch(), a.kind()}) check(x != null && !x.isBlank(), "Fill all fields");
    check(a.number() != null && a.number().matches("\\d{9,18}"), "Invalid account number");
    check(a.ifsc() != null && a.ifsc().matches("[A-Z]{4}0[A-Z0-9]{6}"), "Invalid IFSC");
    User u = users.findById(me(p)).orElseThrow();
    u.accountType = a.source(); u.holder = a.holder(); u.bankName = a.bankName(); u.branch = a.branch();
    u.accountKind = a.kind(); u.ifsc = a.ifsc(); u.accountLast4 = a.number().substring(a.number().length() - 4);
    users.save(u); log(u.id, "Account details updated");
  }

  @PostMapping("/goals/{id}/save") void saveAmount(@PathVariable Long id, @RequestBody Amount a, java.security.Principal p) {
    Goal g = own(id, p); check(!g.paused && a.amount() > 0 && a.amount() <= 10_000_000, "Invalid amount or paused");
    g.saved += a.amount(); goals.save(g); log(g.userId, g.name + ": saved ₹" + a.amount());
  }

  @PostMapping("/goals/{id}/autopay") void autopay(@PathVariable Long id, java.security.Principal p) {
    Goal g = own(id, p); g.autopay = !Boolean.TRUE.equals(g.autopay); goals.save(g);
    log(g.userId, "AutoPay " + (g.autopay ? "enabled" : "cancelled") + " (demo): " + g.name);
  }

  @PostMapping("/goals") void add(@RequestBody GoalForm f, java.security.Principal p) {
    check(f.name() != null && !f.name().isBlank() && f.target() > 0, "Enter name and target");
    check(f.type() != null && Set.of("House","Land","Vehicle","Education","Other").contains(f.type()), "Unknown category");
    Goal g = new Goal(); g.userId = me(p); g.name = f.name(); g.type = f.type(); g.target = f.target();
    goals.save(g); log(g.userId, "Goal created: " + g.name);
  }

  @PostMapping("/goals/{id}/day") void day(@PathVariable Long id, java.security.Principal p) {
    Goal g = own(id, p); check(!g.paused && g.saved < g.target, "Goal is paused or complete");
    g.saved += ++g.days; goals.save(g); log(g.userId, g.name + ": day " + g.days + " saved ₹" + g.days);
  }

  @PostMapping("/goals/{id}/pause") void pause(@PathVariable Long id, java.security.Principal p) {
    Goal g = own(id, p); g.paused = !g.paused; goals.save(g);
  }

  // Records a request only. No money moves and savings stay unchanged until reviewed.
  @PostMapping("/goals/{id}/withdraw") void withdraw(@PathVariable Long id, @RequestBody Withdraw w, java.security.Principal p) {
    Goal g = own(id, p);
    check(w.accepted() && w.amount() > 0 && w.amount() <= g.saved && w.reason() != null && !w.reason().isBlank(), "Check amount, reason and terms");
    log(g.userId, "Withdrawal request: " + g.name + " ₹" + w.amount() + " (" + w.reason() + "), under review");
  }
}
