import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeader } from '../../components/page-header/page-header';

@Component({
  selector: 'app-config-home-page',
  imports: [RouterLink, PageHeader],
  templateUrl: './config-home.html',
  styleUrl: './config-home.scss',
})
export class ConfigHomePage {}
