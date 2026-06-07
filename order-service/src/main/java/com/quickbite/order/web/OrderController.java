package com.quickbite.order.web;

import com.quickbite.order.domain.Order;
import com.quickbite.order.domain.OrderItem;
import com.quickbite.order.domain.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse place(@Valid @RequestBody CreateOrderRequest request,
                               @AuthenticationPrincipal Jwt jwt) {
        String customerId = jwt.getSubject();
        List<OrderItem> items = request.items().stream()
                .map(i -> new OrderItem(i.menuItemId(), i.name(), i.quantity(), i.unitPrice()))
                .toList();
        Order order = orderService.placeOrder(customerId, request.restaurantId(), items);
        return OrderResponse.from(order);
    }

    @GetMapping("/{id}")
    public OrderResponse get(@PathVariable String id) {
        return OrderResponse.from(orderService.get(id));
    }

    @GetMapping("/mine")
    public List<OrderResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return orderService.listForCustomer(jwt.getSubject())
                .stream().map(OrderResponse::from).toList();
    }
}
