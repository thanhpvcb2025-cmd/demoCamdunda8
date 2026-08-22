package com.demo.camunda;

import io.camunda.zeebe.spring.client.annotation.Deployment;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@Deployment(resources = {
    "classpath:processes/validate-leave.bpmn",
    "classpath:processes/leave-request.bpmn"
})
public class CamundaLeaveRequestApplication {

    public static void main(String[] args) {
        SpringApplication.run(CamundaLeaveRequestApplication.class, args);
    }
}
